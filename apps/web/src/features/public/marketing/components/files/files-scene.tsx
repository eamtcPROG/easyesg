import { getTranslations } from 'next-intl/server';
import { MARKETING_MESSAGES } from '../shared/marketing-messages';
import colours from '../shared/scene.module.css';
import { ExcelSheet } from './excel-sheet';
import { PdfPage } from './pdf-page';
import styles from './files-scene.module.css';

/** The PDF page over the Excel sheet, the same figures on both, drawing apart as they come into view. */
export async function FilesScene() {
  const t = await getTranslations(`${MARKETING_MESSAGES}.files`);

  return (
    <svg className={`${colours.scene} ${styles.scene}`} viewBox="0 0 760 500" role="img" aria-label={t('scene')}>
      <g className={styles.sheet}>
        <ExcelSheet />
      </g>
      <g className={styles.page}>
        <PdfPage />
      </g>
    </svg>
  );
}
