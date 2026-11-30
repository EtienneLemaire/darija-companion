import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { cardsRepo, itemsRepo, toAskRepo, type ItemDetail } from '../../data';
import { lessonNumberLabel } from '../../domain/dates';
import { TENSES } from '../../domain/schemas';
import { verbHeadword, verbHeadwordArabic } from '../../domain/verbs';
import {
  genderOf,
  ITEM_TYPE_LABEL,
  STATUS_LABEL,
  TENSE_LABEL,
  type Person,
  type Tense,
} from '../../domain/types';
import { useItemCards, useOpenQuestions } from '../../hooks/data';
import { useArabicSources, useArabicSuggestion } from '../../hooks/useArabicSuggestion';
import { suggestArabic } from '../../domain/translit/suggest';
import { formatDueRelative } from '../../scheduler/format';
import {
  ArabicField,
  ArabicSuggestion,
  Badge,
  Button,
  Callout,
  ConjugationTable,
  ExampleCard,
  Icon,
  InfoTile,
  RelatedChip,
  Section,
  GenderTag,
  Segmented,
  StatusDot,
  TextField,
  VerifiedBadge,
  useToast,
} from '../../ui';
import { ItemAudioButton } from '../audio/ItemAudioButton';
import { AskBox } from '../practice/AskBox';
import s from './ItemDetail.module.css';

/**
 * Fiche (word / verb / sentence). Shown full page on the phone and in the side panel of the
 * desktop library. `readOnly` (the review drawer): nothing that edits the item, no links out of the
 * current flow, no review schedule; only reading, listening and *À demander*.
 */
export function ItemDetailView({ detail, readOnly = false }: { detail: ItemDetail; readOnly?: boolean }) {
  const { item, variants, verbForms, lessons, categories, examples, usedItems, related, replyTo } = detail;
  const toast = useToast();
  const profVariant = variants.find((v) => v.source === 'prof');
  const otherVariants = variants.filter((v) => v !== profVariant);
  const isProfForm = profVariant?.darijaLatin === item.darijaLatin;
  const arabicSources = useArabicSources(!item.darijaArabic || item.type === 'verb');
  const suggestion = useArabicSuggestion(item.darijaArabic ? '' : item.darijaLatin, arabicSources);
  const navigate = useNavigate();
  const mudariForm = verbForms.find((f) => f.tense === 'inaccompli' && f.person === 'howa');
  const mudari = mudariForm && { latin: mudariForm.darijaLatin, arabic: mudariForm.darijaArabic };
  const arabic = verbHeadwordArabic(item.darijaArabic, mudari);
  const head = verbHeadword(item.darijaLatin, mudari);
  const link = (id: string) => (readOnly ? undefined : `/element/${id}`);

  return (
    <>
      <section className={s.hero}>
        <div className={s.typeLine}>
          <span className={s.fr}>{item.french}</span>
          <span className={s.type}>{ITEM_TYPE_LABEL[item.type]}</span>
        </div>
        <div className={s.forms}>
          <div className={item.type === 'sentence' ? s.djSentence : s.dj}>
            {head}
            <GenderTag gender={genderOf(item)} large />
          </div>
          {arabic && (
            <div className={`ar ${item.type === 'sentence' ? s.arSentence : s.ar}`} lang="ar">
              {arabic}
            </div>
          )}
        </div>
        {!readOnly && !item.darijaArabic && suggestion && (
          <button
            type="button"
            className={s.arabicSuggest}
            onClick={() =>
              navigate(`/element/${item.id}/modifier`, { state: { suggestedArabic: suggestion.text } })
            }
          >
            + arabe · suggestion :{' '}
            <span className="ar" lang="ar" dir="rtl">
              {suggestion.text}
            </span>
          </button>
        )}
        <div className={s.badges}>
          <ItemAudioButton itemId={item.id} />
          {isProfForm && (
            <Badge tone="tint" large>
              Forme du prof
            </Badge>
          )}
          {item.darijaArabic && item.arabicOrigin === 'suggested' && (
            <>
              <Badge tone="neutral">arabe suggéré</Badge>
              {!readOnly && (
                <Button
                size="sm"
                variant="ghost"
                onClick={() => void itemsRepo.confirmArabic(item.id).then(() => toast('Arabe confirmé'))}
              >
                  Confirmer
                </Button>
              )}
            </>
          )}
          {item.type === 'sentence' && item.verified && <VerifiedBadge />}
          {item.archivedAt && <Badge tone="neutral">Archivé</Badge>}
        </div>
        {!isProfForm && profVariant && (
          <div className={s.variant}>
            Forme du prof : <b>{profVariant.darijaLatin}</b>
            {profVariant.darijaArabic && (
              <>
                {' '}
                <span className="ar" lang="ar">
                  {profVariant.darijaArabic}
                </span>
              </>
            )}
          </div>
        )}
        {otherVariants
          .filter((v) => v.darijaLatin !== item.darijaLatin)
          .map((v) => (
            <div key={v.id} className={s.variant}>
              Variante : <b>{v.darijaLatin}</b> — {v.source}
              {v.notes ? ` · ${v.notes}` : ''}
            </div>
          ))}
      </section>

      {item.darijaOrigin === 'dictionary' && (
        <Callout
          tone="dashed"
          role="note"
          actions={
            <>
              {!readOnly && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void itemsRepo.markVerified(item.id).then(() => toast('Marqué comme vérifié'))}
                >
                  <Icon name="check" size={16} />
                  Vérifié
                </Button>
              )}
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  void toAskRepo
                    .add(
                      `On dit « ${item.darijaLatin} »${item.darijaArabic ? ` (${item.darijaArabic})` : ''} pour « ${item.french} » ?`,
                    )
                    .then(() => toast('Ajouté à « À demander »'))
                }
              >
                Demander au prof
              </Button>
            </>
          }
        >
          <div className={s.verifyTitle}>Dictionnaire · à vérifier avec le prof</div>
          <div className={s.verifyText}>
            Le darija{item.darijaArabic ? ' et l’arabe viennent' : ' vient'} du Darija Open Dataset. Une fois
            confirmé en cours, marque-le comme vérifié.
          </div>
        </Callout>
      )}

      {!readOnly && item.archivedAt && (
        <Callout
          tone="note"
          row
          actions={
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void itemsRepo.unarchive(item.id).then(() => toast('Désarchivé'))}
            >
              Désarchiver
            </Button>
          }
        >
          Archivé : absent des listes et des révisions. Ses cartes sont conservées.
        </Callout>
      )}

      {item.type === 'verb' && (
        <Conjugation
          verbId={item.id}
          headword={head}
          forms={verbForms}
          sources={arabicSources}
          readOnly={readOnly}
        />
      )}

      {item.notes && (
        <Section title={item.type === 'sentence' ? 'Contexte' : 'Note du prof'} small>
          <div className={s.note}>{item.notes}</div>
        </Section>
      )}

      {replyTo && (
        <Section title="Réponse possible" small>
          <ExampleCard
            to={link(replyTo.id)}
            darija={replyTo.darijaLatin}
            arabic={replyTo.darijaArabic}
            french={replyTo.french}
            verified={replyTo.type === 'sentence' && replyTo.verified}
          />
        </Section>
      )}

      {item.type === 'sentence' && usedItems.length > 0 && (
        <Section title="Mots et verbes utilisés" small>
          <div className={s.chips}>
            {usedItems.map((r) => (
              <RelatedChip key={r.id} to={link(r.id)} darija={r.darijaLatin} french={r.french} />
            ))}
          </div>
        </Section>
      )}

      {examples.length > 0 && (
        <Section title={examples.length > 1 ? 'Exemples' : 'Exemple'} small>
          {examples.map((e) => (
            <ExampleCard
              key={e.id}
              to={link(e.id)}
              darija={e.darijaLatin}
              arabic={e.darijaArabic}
              french={e.french}
              verified={e.type === 'sentence' && e.verified}
            />
          ))}
        </Section>
      )}

      {(related.length > 0 || (item.type !== 'sentence' && usedItems.length > 0)) && (
        <Section title="Liés" small>
          <div className={s.chips}>
            {[...(item.type !== 'sentence' ? usedItems : []), ...related].map((r) => (
              <RelatedChip key={r.id} to={link(r.id)} darija={r.darijaLatin} french={r.french} />
            ))}
          </div>
        </Section>
      )}

      <section className={s.tiles}>
        <InfoTile label="Source">
          {lessons.length
            ? lessons.map((l, i) => (
                <span key={l.id}>
                  {i > 0 && ', '}
                  {readOnly ? (
                    `Leçon ${lessonNumberLabel(l.number)} · ${l.title}`
                  ) : (
                    <Link to={`/lecons/${l.id}`}>
                      Leçon {lessonNumberLabel(l.number)} · {l.title}
                    </Link>
                  )}
                </span>
              ))
            : '—'}
        </InfoTile>
        <InfoTile label="Thème">
          {categories.length ? categories.map((c) => c.name).join(', ') : '—'}
        </InfoTile>
      </section>

      {readOnly ? (
        <AskBox lead={ASK_LEAD[item.type]} prefill={`« ${head} » : `} />
      ) : (
        <ReviewStatus itemId={item.id} />
      )}
    </>
  );
}

const ASK_LEAD = {
  word: 'Une question sur ce mot ?',
  verb: 'Une question sur ce verbe ?',
  sentence: 'Une question sur cette phrase ?',
} as const;

function ReviewStatus({ itemId }: { itemId: string }) {
  const data = useItemCards(itemId);
  const toast = useToast();
  if (!data) return null;
  const { cards, status, reviews } = data;
  const now = Date.now();
  const scheduled = cards.filter((c) => c.state !== 'new' && c.direction !== 'cloze');
  const nextDue = scheduled.length ? Math.min(...scheduled.map((c) => c.due)) : undefined;
  const text =
    status === 'new'
      ? 'Pas encore révisé.'
      : [
          `${reviews} révision${reviews > 1 ? 's' : ''}`,
          nextDue !== undefined && status !== 'due' ? `prochaine ${formatDueRelative(nextDue, now)}` : null,
        ]
          .filter(Boolean)
          .join(' · ');

  return (
    <Callout
      tone="accent"
      row
      actions={
        status !== 'new' ? (
          <Button
            variant="accentOutline"
            size="sm"
            onClick={() => {
              if (
                !window.confirm(
                  'Réinitialiser la révision de cet élément ? Il repartira comme nouveau (l’historique est gardé).',
                )
              )
                return;
              void cardsRepo.reset(itemId).then(() => toast('Révision réinitialisée'));
            }}
          >
            Réinitialiser
          </Button>
        ) : undefined
      }
    >
      <div className={s.statusTitle}>
        <StatusDot status={status} />
        {STATUS_LABEL[status]}
      </div>
      <div>{text}</div>
    </Callout>
  );
}

/**
 * Only the base form is known for this tense: nothing to compare yet, so offer to ask the teacher for the
 * rest (À demander feeds the next lesson).
 */
function AskConjugation({ question }: { question: string }) {
  const open = useOpenQuestions();
  const toast = useToast();
  if (!open) return null;
  const asked = open.some((q) => q.text === question);
  return (
    <div className={s.askLine}>
      Seule la forme de base est saisie.{' '}
      {asked ? (
        <span className={s.askDone}>Déjà dans À demander</span>
      ) : (
        <button
          type="button"
          className={s.askButton}
          onClick={() => void toAskRepo.add(question).then(() => toast('Ajouté à À demander'))}
        >
          Demander la conjugaison au prof
        </button>
      )}
    </div>
  );
}

/** Segmented Accompli / Inaccompli + table; "+" on a missing person adds it inline. */
function Conjugation({
  verbId,
  headword,
  forms,
  sources,
  readOnly,
}: {
  verbId: string;
  /** `kteb / ykteb`, for the question to the teacher. */
  headword: string;
  forms: ItemDetail['verbForms'];
  sources: ReturnType<typeof useArabicSources>;
  readOnly: boolean;
}) {
  const [tense, setTense] = useState<Tense>(() =>
    forms.some((f) => f.tense === 'inaccompli') || !forms.length ? 'inaccompli' : 'accompli',
  );
  const [adding, setAdding] = useState<Person | null>(null);
  const [latin, setLatin] = useState('');
  const [arabic, setArabic] = useState('');
  const [suggested, setSuggested] = useState<string | undefined>();
  const toast = useToast();
  const shown = forms.filter((f) => f.tense === tense);
  const onlyHowa = shown.length === 1 && shown[0].person === 'howa';
  const formSuggestion =
    adding && sources && latin.trim() && !arabic.trim() ? suggestArabic(latin, sources) : null;

  const save = async () => {
    if (!adding || !latin.trim()) return;
    await itemsRepo.setVerbForm(verbId, {
      tense,
      person: adding,
      darijaLatin: latin,
      darijaArabic: arabic,
      arabicOrigin: suggested && arabic.trim() === suggested.trim() ? 'suggested' : undefined,
    });
    toast(`Ajouté : ${latin.trim()}`);
    setAdding(null);
    setLatin('');
    setArabic('');
    setSuggested(undefined);
  };

  return (
    <Section title="Conjugaison" small>
      <Segmented<Tense>
        variant="sunken"
        label="Temps"
        value={tense}
        onChange={(t) => {
          setTense(t);
          setAdding(null);
        }}
        options={TENSES.map((t) => ({ value: t, label: TENSE_LABEL[t] }))}
      />
      <ConjugationTable tense={tense} forms={shown} onAdd={readOnly ? undefined : (p) => setAdding(p)} />
      {onlyHowa && !adding && <AskConjugation question={`Conjugaison de ${headword} (${TENSE_LABEL[tense]})`} />}
      {adding && (
        <form
          className={s.inlineForm}
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <div className={s.inlineTitle}>
            {TENSE_LABEL[tense]} · {adding}
          </div>
          <TextField
            label="Forme (lettres latines)"
            latinDarija
            compact
            autoFocus
            value={latin}
            onChange={setLatin}
          />
          {formSuggestion && (
            <ArabicSuggestion
              compact
              suggestion={formSuggestion}
              onApply={(a) => {
                setArabic(a);
                setSuggested(a);
              }}
            />
          )}
          <ArabicField label="Écriture arabe (facultatif)" compact value={arabic} onChange={setArabic} />
          <div className={s.inlineActions}>
            <Button type="submit" size="sm" disabled={!latin.trim()}>
              Ajouter
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setAdding(null)}>
              Annuler
            </Button>
          </div>
        </form>
      )}
      <div className={s.hint}>
        Seules les formes vues en cours sont affichées.{readOnly ? '' : ' « + » pour en ajouter une.'}
      </div>
    </Section>
  );
}
