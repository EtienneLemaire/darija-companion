import { useState } from 'react';
import { toAskRepo } from '../../data';
import { fillTemplate, SENTENCE_TEMPLATES } from '../../domain/templates';
import type { Item } from '../../domain/types';
import { useKnownWords, useTemplateExamples } from '../../hooks/data';
import {
  Badge,
  Button,
  Callout,
  ExampleCard,
  FilterChip,
  Page,
  PageHeader,
  PageTitle,
  Section,
  TextField,
  useToast,
} from '../../ui';
import { ItemPicker } from '../library/ItemPicker';
import s from './Practice.module.css';

/** Known words offered as chips, the same ones in step 2 (French) and step 3 (darija). */
const SUGGESTED = 12;

/**
 * Sentence builder (spec §6, plan Phase 8): pick a template and a known word → French intention →
 * assemble the Darija yourself (typing or tapping known words) → compare with saved examples.
 * Nothing is generated or corrected automatically; only saved sentences are shown.
 */
export function SentenceBuilderPage() {
  const toast = useToast();
  const [templateId, setTemplateId] = useState(SENTENCE_TEMPLATES[0].id);
  const [word, setWord] = useState<Item | null>(null);
  const [attempt, setAttempt] = useState('');
  const [revealed, setRevealed] = useState(false);
  const template = SENTENCE_TEMPLATES.find((t) => t.id === templateId)!;
  const known = useKnownWords();
  const examples = useTemplateExamples(revealed ? templateId : undefined, word?.id);

  const intention = fillTemplate(template, word ? word.french : '___');
  const reset = () => {
    setAttempt('');
    setRevealed(false);
  };
  const append = (dj: string) => setAttempt((a) => (a.trim() ? `${a.trim()} ${dj}` : dj));

  return (
    <Page withHeader>
      <PageHeader backLabel="Pratiquer" backTo="/pratiquer" />
      <PageTitle>Constructeur de phrases</PageTitle>

      <Section title="1 · Modèle" small>
        <div className={s.chips} role="radiogroup" aria-label="Modèle de phrase">
          {SENTENCE_TEMPLATES.map((t) => (
            <FilterChip
              key={t.id}
              role="radio"
              aria-checked={t.id === templateId}
              selected={t.id === templateId}
              onClick={() => {
                setTemplateId(t.id);
                reset();
              }}
            >
              {t.french}
            </FilterChip>
          ))}
        </div>
      </Section>

      <Section title={`2 · ${template.slot.charAt(0).toUpperCase()}${template.slot.slice(1)}`} small>
        <ItemPicker
          label="Chercher un mot ou un verbe"
          placeholder="Chercher un mot ou un verbe"
          types={['word', 'verb']}
          single
          selected={word ? [word] : []}
          onAdd={(i) => {
            setWord(i);
            reset();
          }}
          onRemove={() => {
            setWord(null);
            reset();
          }}
        />
        {!word && known && known.length > 0 && (
          <div className={s.chips}>
            {known.slice(0, SUGGESTED).map((k) => (
              <FilterChip
                key={k.id}
                onClick={() => {
                  setWord(k);
                  reset();
                }}
              >
                {k.french}
              </FilterChip>
            ))}
          </div>
        )}
      </Section>

      <section className={s.intention} aria-live="polite">
        <div className={s.intentionLabel}>Comment dire</div>
        <div className={s.intentionText}>{intention}</div>
      </section>

      <Section title="3 · En darija" small>
        <TextField
          label="Ma phrase"
          latinDarija
          placeholder="Tape ou touche les mots ci-dessous"
          value={attempt}
          onChange={(v) => {
            setAttempt(v);
            setRevealed(false);
          }}
        />
        {known && known.length > 0 && (
          <div className={s.chips} aria-label="Mots que tu connais">
            {(word ? [word, ...known.filter((k) => k.id !== word.id)] : known)
              .slice(0, SUGGESTED)
              .map((k) => (
                <FilterChip
                  key={k.id}
                  onClick={() => append(k.darijaLatin)}
                  aria-label={`Ajouter ${k.darijaLatin} (${k.french})`}
                >
                  {k.darijaLatin}
                </FilterChip>
              ))}
          </div>
        )}
        <div className={s.row}>
          <Button size="lg" className={s.grow} onClick={() => setRevealed(true)}>
            Voir les exemples enregistrés
          </Button>
          {attempt && (
            <Button variant="ghost" size="sm" onClick={reset}>
              Effacer
            </Button>
          )}
        </div>
      </Section>

      {revealed && (
        <Section title="Exemples" small>
          <p className={s.soon}>
            Ta phrase n'est pas corrigée automatiquement : compare-la avec ce que ton prof a validé.
          </p>
          {attempt.trim() && (
            <div className={s.mine}>
              <span className={s.answerLabel}>Ta version</span>
              <b>{attempt}</b>
            </div>
          )}
          {examples?.map(({ sentence, usesItem }) => (
            <div key={sentence.id} className={s.qa}>
              {usesItem && <Badge tone="tint">avec « {word?.darijaLatin} »</Badge>}
              <ExampleCard
                to={`/element/${sentence.id}`}
                darija={sentence.darijaLatin}
                arabic={sentence.darijaArabic}
                french={sentence.french}
                verified={sentence.type === 'sentence' && sentence.verified}
              />
              {!(sentence.type === 'sentence' && sentence.verified) && (
                <span className={s.unverified}>Pas encore vérifiée par le prof</span>
              )}
            </div>
          ))}
          {examples && examples.length === 0 && (
            <Callout tone="dashed">Aucune phrase « {template.french} » enregistrée pour l'instant.</Callout>
          )}
          <Button
            variant="secondary"
            block
            onClick={() =>
              void toAskRepo
                .add(
                  `Comment dire « ${intention} » ?${attempt.trim() ? ` (ma version : ${attempt.trim()})` : ''}`,
                )
                .then(() => toast('Noté pour la prochaine leçon'))
            }
          >
            Demander au prof de vérifier
          </Button>
        </Section>
      )}
    </Page>
  );
}
