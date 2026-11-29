import type { PronunciationItem } from '../../data';
import { ITEM_TYPE_LABEL } from '../../domain/types';
import { TypeTag } from '../../ui';
import { cx } from '../../ui/cx';
import { headword } from './format';
import s from './Pronunciation.module.css';

/** Latin big, Arabic per the setting, French small. */
export function ItemHead({
  item,
  showArabic,
  large,
}: {
  item: PronunciationItem;
  showArabic: boolean;
  large?: boolean;
}) {
  return (
    <div className={cx(s.item, large && s.itemLarge)}>
      {large && <TypeTag>{ITEM_TYPE_LABEL[item.type].toUpperCase()}</TypeTag>}
      <span className={s.latin}>{headword(item)}</span>
      {showArabic && item.darijaArabic && (
        <span className={cx('ar', s.arabic)} lang="ar" dir="rtl">
          {item.darijaArabic}
        </span>
      )}
      <span className={s.french}>{item.french}</span>
    </div>
  );
}
