import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { lessonsRepo } from '../../data';
import { todayIso } from '../../domain/dates';
import { lessonInputSchema } from '../../domain/schemas';
import type { LessonStatus } from '../../domain/types';
import { useLesson, useLessonSummary, useNextLessonNumber } from '../../hooks/data';
import { under, useLeave, useUnsavedChangesGuard } from '../../platform/navigation';
import {
  Button,
  Page,
  PageHeader,
  PageTitle,
  Segmented,
  TextArea,
  TextField,
  useAsyncAction,
  useToast,
} from '../../ui';
import { NotFound } from '../../app/NotFound';
import s from './Lessons.module.css';

const DISCARD = 'Quitter sans enregistrer ?\n\nTes modifications de la leçon seront perdues.';

interface FormState {
  number: string;
  title: string;
  date: string;
  reference: string;
  notes: string;
  status: LessonStatus;
}

/** New lesson (/lecons/nouvelle) and edit (/lecons/:id/modifier). */
export function LessonFormPage() {
  const { lessonId } = useParams();
  const editing = !!lessonId;
  const navigate = useNavigate();
  const leave = useLeave();
  const toast = useToast();
  const { busy, run } = useAsyncAction();
  const existing = useLesson(lessonId);
  const summary = useLessonSummary(lessonId);
  const nextNumber = useNextLessonNumber();

  const [form, setForm] = useState<FormState | null>(null);
  // The form as first filled: anything else is unsaved.
  const [initial, setInitial] = useState<FormState | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});

  // Initialise once the data is there.
  useEffect(() => {
    if (form) return;
    let first: FormState | null = null;
    if (editing && existing) {
      first = {
        number: String(existing.number),
        title: existing.title,
        date: existing.date,
        reference: existing.reference ?? '',
        notes: existing.notes ?? '',
        status: existing.status,
      };
    } else if (!editing && nextNumber !== undefined) {
      first = {
        number: String(nextNumber),
        title: '',
        date: todayIso(),
        reference: '',
        notes: '',
        status: 'in_progress',
      };
    }
    if (first) {
      setForm(first);
      setInitial(first);
    }
  }, [editing, existing, nextNumber, form]);

  const dirty = !!form && !!initial && JSON.stringify(form) !== JSON.stringify(initial);
  // Leaving with unsaved changes (back link, tabs, Android / browser back) asks first.
  const allowLeave = useUnsavedChangesGuard(dirty, DISCARD);

  if (editing && existing === undefined) return null;
  if (editing && !existing) return <NotFound what="Cette leçon" />;
  if (!form) return null;

  const set = (patch: Partial<FormState>) => setForm({ ...form, ...patch });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = lessonInputSchema.safeParse(form);
    if (!parsed.success) {
      const errs: typeof errors = {};
      for (const issue of parsed.error.issues) errs[issue.path[0] as keyof FormState] = issue.message;
      setErrors(errs);
      return;
    }
    void run(async () => {
      if (editing) {
        await lessonsRepo.update(lessonId!, parsed.data);
        toast('Leçon mise à jour');
        allowLeave();
        leave.up(`/lecons/${lessonId}`);
      } else {
        const lesson = await lessonsRepo.create(parsed.data);
        allowLeave();
        // The new lesson takes the form's place: Back doesn't return to an empty form.
        navigate(`/lecons/${lesson.id}`, { replace: true });
      }
    });
  };

  const remove = async () => {
    const n = summary?.itemCount ?? 0;
    const ok = window.confirm(
      `Supprimer la leçon « ${existing!.title} » ?\n\n` +
        (n
          ? `Ses ${n} élément${n > 1 ? 's' : ''} restent dans ta bibliothèque.`
          : 'Elle ne contient aucun élément.'),
    );
    if (!ok) return;
    await run(async () => {
      await lessonsRepo.delete(lessonId!);
      toast('Leçon supprimée');
      allowLeave();
      // Back past the deleted lesson's pages (lesson, form), to where the learner was before.
      leave.afterDelete(under(`/lecons/${lessonId}`), '/lecons');
    });
  };

  return (
    <Page withHeader>
      <PageHeader
        backLabel={editing ? 'Annuler' : 'Mes leçons'}
        backTo={editing ? `/lecons/${lessonId}` : '/lecons'}
      />
      <PageTitle>{editing ? 'Modifier la leçon' : 'Nouvelle leçon'}</PageTitle>

      <form className={s.form} onSubmit={submit} noValidate>
        <div className={s.twoCols}>
          <TextField
            label="Numéro"
            inputMode="numeric"
            value={form.number}
            onChange={(number) => set({ number: number.replace(/\D/g, '') })}
            error={errors.number}
          />
          <TextField
            label="Titre"
            placeholder="ex. Au marché"
            value={form.title}
            onChange={(title) => set({ title })}
            error={errors.title}
            autoFocus={!editing}
          />
        </div>
        <TextField
          label="Date"
          type="date"
          value={form.date}
          onChange={(date) => set({ date })}
          error={errors.date}
        />
        <TextField
          label="Référence (manuel, prof)"
          light
          placeholder="ex. Manuel p. 42–45"
          value={form.reference}
          onChange={(reference) => set({ reference })}
        />
        <TextArea
          label="Note du prof"
          placeholder="ce qu'il faut retenir, conseils…"
          value={form.notes}
          onChange={(notes) => set({ notes })}
        />
        <div className={s.fieldBlock}>
          <span className={s.label}>Statut</span>
          <Segmented<LessonStatus>
            variant="sunken"
            label="Statut"
            value={form.status}
            onChange={(status) => set({ status })}
            options={[
              { value: 'in_progress', label: 'En cours' },
              { value: 'completed', label: 'Terminée' },
            ]}
          />
        </div>

        <div className={s.formActions}>
          <Button type="submit" size="lg" block disabled={busy}>
            {editing ? 'Enregistrer' : 'Créer la leçon'}
          </Button>
        </div>

        {editing && (
          <div className={s.danger}>
            <Button variant="danger" block disabled={busy} onClick={() => void remove()}>
              Supprimer la leçon
            </Button>
          </div>
        )}
      </form>
    </Page>
  );
}
