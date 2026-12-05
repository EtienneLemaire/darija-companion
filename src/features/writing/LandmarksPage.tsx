import { cx, Icon, Page, PageHeader, PageTitle } from '../../ui';
import { WRITING } from './paths';
import s from './Writing.module.css';

interface Landmark {
  title: string;
  text: string;
  ex: { lat: string; ar: string }[];
}

// Short vowels are written `a` in Latin (Arabic has no `e`); the article is `al-`, as the learner is taught.
const LANDMARKS: Landmark[] = [
  {
    title: 'Les voyelles courtes ne s’écrivent pas',
    text: 'Tu entends b-a-n-t, tu écris ب ن ت. Seules les voyelles longues ont une lettre : a avec ا, ou avec و, i avec ي. Une consonne doublée, comme le zz de bzzaf, ne s’écrit qu’une fois.',
    ex: [
      { lat: 'bant', ar: 'بنت' },
      { lat: 'bzzaf', ar: 'بزاف' },
    ],
  },
  {
    title: 'لا : un lien obligatoire',
    text: 'Quand ل est suivie de ا, on ne les écrit jamais côte à côte : elles se croisent en لا. C’est aussi le mot « non ».',
    ex: [{ lat: 'la', ar: 'لا' }],
  },
  {
    title: 'ة : la fin en -a',
    text: 'Beaucoup de mots féminins finissent par ce ه à deux points. On ne la trouve qu’en fin de mot.',
    ex: [{ lat: 'qahwa', ar: 'قهوة' }],
  },
  {
    title: 'ال : l’article al-',
    text: 'Le al- collé au début d’un mot s’écrit toujours ال, même quand il se fond dans la lettre suivante, comme dans ad-dar.',
    ex: [
      { lat: 'al-qahwa', ar: 'القهوة' },
      { lat: 'ad-dar', ar: 'الدار' },
    ],
  },
  {
    title: 'Tes chiffres de chat sont des lettres',
    text: 'Tu tapes déjà 3 et 7 dans tes notes. Ce sont deux lettres arabes que tu apprendras aux étapes 3 et 5.',
    ex: [
      { lat: '7', ar: 'ح' },
      { lat: '3', ar: 'ع' },
    ],
  },
  {
    title: 'Le darija n’a pas d’orthographe fixe',
    text: 'Sur un panneau, un menu ou un message, le même mot peut s’écrire autrement que dans ton cours. Ici, c’est la forme de ton prof qui sert de référence.',
    ex: [],
  },
];

/** Repères (Claude Design "Repères — ce qui ne s'écrit pas"): what surprises when going from Latin to Arabic. */
export function LandmarksPage() {
  return (
    <Page withHeader>
      <PageHeader backLabel="Écriture" backTo={WRITING} />
      <div className={s.stack}>
        <header className={s.header}>
          <PageTitle>Repères</PageTitle>
          <p className={s.intro}>Ce qui surprend quand on passe du darija en lettres latines à l’arabe.</p>
        </header>
        {LANDMARKS.map((c) => (
          <section key={c.title} className={s.card}>
            <h2 className={s.cardTitle}>{c.title}</h2>
            <p className={s.smallText}>{c.text}</p>
            {c.ex.length > 0 && (
              <div className={s.examples}>
                {c.ex.map((e) => (
                  <span key={e.lat} className={s.example}>
                    <span className={s.exampleLatin}>{e.lat}</span>
                    <Icon name="arrowRight" size={14} />
                    <span className={cx('ar', s.exampleAr)} lang="ar">
                      {e.ar}
                    </span>
                  </span>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
    </Page>
  );
}
