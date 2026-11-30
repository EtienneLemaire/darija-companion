import { useState, type ReactNode } from 'react';
import type { Rating, Tense } from '../../domain/types';
import {
  ActionPill,
  ArabicField,
  AudioButton,
  AudioRecorderField,
  Badge,
  BottomSheet,
  Button,
  Callout,
  ChipLink,
  ConjugationTable,
  ExampleCard,
  FilterChip,
  HeroCard,
  InfoTile,
  ItemRow,
  LessonCard,
  LessonChip,
  ListGroup,
  Page,
  PageHeader,
  PageTitle,
  ProgressBar,
  QuickAddGrid,
  QuickAddTile,
  RatingBar,
  RelatedChip,
  ReviewCard,
  SearchField,
  Section,
  Segmented,
  StatTile,
  StatusLegend,
  Tabs,
  TextField,
  WeekDots,
  WordChip,
} from '../../ui';
import s from './UiGallery.module.css';

const WAVE = [0.0,0.03,0.05,0.07,0.08,0.08,0.07,0.06,0.04,0.01,0.02,0.04,0.06,0.07,0.08,0.86,0.73,0.52,0.25,0.05,0.34,0.59,0.78,0.88,0.89,0.8,0.62,0.37,0.08,0.22,0.49,0.71,0.85,0.9,0.85,0.7,0.48,0.21,0.09,0.38,0.62,0.8,0.89,0.88,0.07,0.05,0.03,0.0,0.02,0.05,0.07,0.08,0.08,0.07,0.06,0.04,0.01,0.01,0.04,0.06,0.07,0.08,0.08,0.07];

/** Throwaway gallery (plan Phase 1) to compare components with the Claude Design screens on the phone. */
export function UiGallery() {
  const [fr, setFr] = useState('la monnaie');
  const [dj, setDj] = useState('s-sarf');
  const [ar, setAr] = useState('');
  const [q, setQ] = useState('');
  const [tab, setTab] = useState('word');
  const [seg, setSeg] = useState('all');
  const [tense, setTense] = useState<Tense>('accompli');
  const [revealed, setRevealed] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [rated, setRated] = useState<Rating | null>(null);

  return (
    <Page withHeader>
      <PageHeader backLabel="Réglages" backTo="/reglages" action={<ActionPill>Modifier</ActionPill>} />
      <PageTitle>Galerie UI</PageTitle>
      <p className={s.lead}>
        Arabe hors ligne (Noto Naskh) : <span className="ar">الفلوس · بغيت واحد أتاي، عافاك.</span>
      </p>

      <Demo name="HeroCard · QuickAdd · WeekDots (Accueil)">
        <HeroCard
          eyebrow="Révision du jour"
          title="14 cartes à revoir"
          detail="Environ 7 minutes · 3 nouvelles prêtes"
          action={
            <Button variant="onDark" block>
              Commencer la révision
            </Button>
          }
        />
        <Section title="Continuer">
          <LessonCard
            to="#"
            number="08"
            title="Au marché"
            meta="Mardi 24 nov. · 9 éléments · 2 à compléter"
          />
        </Section>
        <Section title="Ajout rapide">
          <QuickAddGrid>
            <QuickAddTile label="Mot" onClick={() => setSheet(true)} />
            <QuickAddTile label="Verbe" onClick={() => setSheet(true)} />
            <QuickAddTile label="Phrase" onClick={() => setSheet(true)} />
          </QuickAddGrid>
        </Section>
        <div className={s.row}>
          <ChipLink to="#" accent>
            Au café
          </ChipLink>
          <ChipLink to="#">Au marché</ChipLink>
          <ChipLink to="#">Se présenter</ChipLink>
        </div>
        <WeekDots days={[true, true, true, true, true, false, false]} />
      </Demo>

      <Demo name="Segmented pill · ItemRow (Leçon)">
        <div className={s.row}>
          <span className={s.eyebrow}>LEÇON 08</span>
          <Badge>En cours</Badge>
        </div>
        <Segmented
          label="Filtre"
          value={seg}
          onChange={setSeg}
          options={[
            { value: 'all', label: 'Tout · 9' },
            { value: 'w', label: 'Mots · 5' },
            { value: 'v', label: 'Verbes · 2' },
            { value: 's', label: 'Phrases · 2' },
          ]}
        />
        <ListGroup>
          <ItemRow to="#" title="l-khodra" subtitle="les légumes" arabic="الخضرة" />
          <ItemRow to="#" title="rkhis" subtitle="bon marché" showMissingArabic />
          <ItemRow to="#" title="bgha" subtitle="vouloir" arabic="بغا" tag="VERBE" />
          <ItemRow
            to="#"
            title="Bshhal hadi ?"
            subtitle="C'est combien ?"
            arabic="بشحال هادي؟"
            tag="PHRASE"
          />
        </ListGroup>
      </Demo>

      <Demo name="Fields · Callout · Chips (Ajout rapide)">
        <LessonChip label="Leçon 08 · Au marché" />
        <TextField label="Sens en français" value={fr} onChange={setFr} placeholder="ex. la monnaie" />
        <TextField
          label="Darija (lettres latines)"
          latinDarija
          value={dj}
          onChange={setDj}
          placeholder="ex. s-sarf"
        />
        <ArabicField label="Écriture arabe" value={ar} onChange={setAr} placeholder="الفلوس" />
        <Callout
          actions={
            <>
              <Button variant="dark" size="sm">
                Lier à cette leçon
              </Button>
              <Button variant="accentOutline" size="sm">
                Créer quand même
              </Button>
            </>
          }
        >
          <b>Déjà dans ta bibliothèque :</b> l-flous — l'argent (Leçon 05). Rien ne sera écrasé.
        </Callout>
        <div className={s.row}>
          <FilterChip selected>Courses et argent</FilterChip>
          <FilterChip>Au marché</FilterChip>
          <FilterChip tone="dashed">+ Thème</FilterChip>
        </div>
        <Button size="lg" block onClick={() => setSheet(true)}>
          Ouvrir une BottomSheet
        </Button>
      </Demo>

      <Demo name="Search · Tabs · status (Bibliothèque)">
        <SearchField value={q} onChange={setQ} />
        <Tabs
          label="Type"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'word', label: 'Vocabulaire' },
            { value: 'verb', label: 'Verbes' },
            { value: 'sentence', label: 'Phrases' },
          ]}
        />
        <div className={s.row}>
          <FilterChip>Thème ▾</FilterChip>
          <FilterChip>Leçon ▾</FilterChip>
          <FilterChip tone="accent">À réviser · 6</FilterChip>
          <FilterChip>Incomplets</FilterChip>
        </div>
        <ListGroup>
          <ItemRow to="#" status="due" title="l-flous" subtitle="l'argent · Leçon 05" arabic="الفلوس" />
          <ItemRow to="#" status="learning" title="s-sarf" subtitle="la monnaie · Leçon 05" arabic="الصرف" />
          <ItemRow to="#" status="known" title="atay" subtitle="le thé · Leçon 02" arabic="أتاي" />
        </ListGroup>
        <StatusLegend />
      </Demo>

      <Demo name="Prononciation (enregistrement)">
        {(
          [
            { kind: 'empty' },
            { kind: 'recording', elapsedMs: 1400, maxMs: 15000, level: 0.6 },
            { kind: 'processing' },
            { kind: 'take', durationMs: 1100, bytes: 4100, playing: false, kept: [0.22, 0.7], wave: WAVE },
          ] as const
        ).map((state, i) => (
          <AudioRecorderField
            key={i}
            state={state.kind === 'take' ? { ...state, wave: [...state.wave], kept: [...state.kept] } : state}
            onRecord={() => undefined}
            onStop={() => undefined}
            onPlay={() => undefined}
            onRedo={() => undefined}
            onDelete={() => undefined}
          />
        ))}
      </Demo>

      <Demo name="Fiche mot">
        <div className={s.row}>
          <AudioButton playing={false} durationMs={1100} onClick={() => undefined} />
          <Badge tone="tint" large>
            Forme du prof
          </Badge>
        </div>
        <ExampleCard darija="Ma 3ndich l-flous." arabic="ما عنديش الفلوس." french="Je n'ai pas d'argent." />
        <div className={s.row}>
          <RelatedChip to="#" darija="khlles" french="payer" />
          <RelatedChip to="#" darija="s-sarf" french="la monnaie" />
        </div>
        <div className={s.grid2}>
          <InfoTile label="Source">Leçon 05 · Courses</InfoTile>
          <InfoTile label="Thème">Courses et argent</InfoTile>
        </div>
        <Callout
          row
          actions={
            <Button variant="accentOutline" size="sm">
              Réinitialiser
            </Button>
          }
        >
          <div>
            <b>À réviser aujourd'hui</b>
          </div>
          <div>En apprentissage · 4 révisions</div>
        </Callout>
      </Demo>

      <Demo name="Fiche verbe">
        <Segmented<Tense>
          variant="sunken"
          label="Temps"
          value={tense}
          onChange={setTense}
          options={[
            { value: 'accompli', label: 'Accompli' },
            { value: 'inaccompli', label: 'Inaccompli' },
          ]}
        />
        <ConjugationTable
          onAdd={() => {}}
          tense={tense}
          forms={
            tense === 'accompli'
              ? [
                  { person: 'ana', darijaLatin: 'bghit', darijaArabic: 'بغيت' },
                  { person: 'nta', darijaLatin: 'bghiti', darijaArabic: 'بغيتي' },
                  { person: 'nti', darijaLatin: 'bghiti', darijaArabic: 'بغيتي' },
                  { person: 'howa', darijaLatin: 'bgha', darijaArabic: 'بغا' },
                ]
              : [
                  { person: 'ana', darijaLatin: 'kanbghi', darijaArabic: 'كنبغي' },
                  { person: 'nta', darijaLatin: 'katbghi' },
                  { person: 'nti', darijaLatin: 'katbghi' },
                  { person: 'howa', darijaLatin: 'kaybghi', darijaArabic: 'كيبغي' },
                  { person: 'homa', darijaLatin: 'kaybghiw', darijaArabic: 'كيبغيو' },
                ]
          }
        />
      </Demo>

      <Demo name="Révision">
        <ProgressBar value={4} max={14} />
        <div className={s.review}>
          <ReviewCard
            promptLabel="Comment dire"
            prompt="C'est trop cher !"
            revealed={revealed}
            answer="Ghali bzzaf !"
            answerArabic="غالي بزاف!"
            note="« bzzaf » = beaucoup, trop. Vu en Leçon 08."
          />
        </div>
        {revealed ? (
          <RatingBar
            onRate={(r) => {
              setRated(r);
              setRevealed(false);
            }}
          />
        ) : (
          <div className={s.row}>
            <Button variant="secondary" size="lg" onClick={() => setRevealed(true)}>
              Je ne sais pas
            </Button>
            <Button size="lg" className={s.grow} onClick={() => setRevealed(true)}>
              Afficher la réponse
            </Button>
          </div>
        )}
        {rated && <p className={s.lead}>Dernière note : {rated}</p>}
      </Demo>

      <Demo name="Fin de séance · Situation">
        <div className={s.grid3}>
          <StatTile value={10} label="Je savais" />
          <StatTile value={3} label="Hésité" tone="accent" />
          <StatTile value={1} label="Oublié" tone="danger" />
        </div>
        <div className={s.row}>
          <WordChip darija="atay" french="le thé" />
          <WordChip darija="qahwa" french="le café" />
          <WordChip darija="7lib" french="le lait" />
        </div>
        <ExampleCard
          verified
          darija="Wa7d l-qahwa b l-7lib, 3afak."
          arabic="واحد القهوة بالحليب، عافاك."
          french="Un café au lait, s'il te plaît."
        />
        <Callout
          tone="dashed"
          row
          actions={
            <Button variant="secondary" size="sm">
              + À demander
            </Button>
          }
        >
          Il te manque un mot ?<br />
          <span className="muted">Note-le pour la prochaine leçon.</span>
        </Callout>
      </Demo>

      <BottomSheet
        open={sheet}
        title="Nouveau mot"
        onClose={() => setSheet(false)}
        footer={
          <>
            <Button size="lg" block>
              Enregistrer et ajouter un autre
            </Button>
            <Button variant="secondary" block onClick={() => setSheet(false)}>
              Enregistrer
            </Button>
          </>
        }
      >
        <LessonChip label="Leçon 08 · Au marché" />
        <TextField label="Sens en français" value={fr} onChange={setFr} />
        <TextField label="Darija (lettres latines)" latinDarija value={dj} onChange={setDj} />
      </BottomSheet>
    </Page>
  );
}

function Demo({ name, children }: { name: string; children: ReactNode }) {
  return (
    <section className={s.demo}>
      <h2 className={s.demoName}>{name}</h2>
      <div className={s.demoBody}>{children}</div>
    </section>
  );
}
