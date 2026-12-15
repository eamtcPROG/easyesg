import { DataSource } from 'typeorm';
import configuration from '@api/config/configuration';
import { S3ObjectStorage } from '@api/infrastructure/adapters/object-storage/s3-object-storage';
import { XlsxEnergyWorksheetWriter } from '@api/infrastructure/adapters/workbook/xlsx-energy-worksheet.writer';
import { LatestFactorSetRepository } from '@api/infrastructure/persistence/core/latest-factor-set.repository';
import { HelpDownloadSlotsRepository } from '@api/infrastructure/persistence/platform/help-download-slots.repository';
import { downloadsDirectory } from '@api/modules/platform/content/services/committed-download';
import { KeepWorksheetInStep } from '@api/modules/platform/content/use-cases/keep-worksheet-in-step.use-case';
import { ConfigurationPublisher } from './configuration-publisher.service';
import { SEED_DIRECTORY, seedConfiguration } from './seed-configuration';
import { storeSeedDownloads } from './store-seed-downloads';

/**
 * Object storage, as the api reaches it (`OBJECT_STORAGE_*`, read through `config/configuration.ts`) — **required**: the
 * downloads' files are stored before their artefacts are published (task 234; §12.5.6's task-234 row (2)), and a seed
 * that published a download with no file would answer every reader of it with a failure.
 */
function objectStorage(): S3ObjectStorage {
  const { endpoint, region, bucket, accessKeyId, secretAccessKey } = configuration().objectStorage;
  if (!endpoint || !accessKeyId || !secretAccessKey) {
    throw new Error(
      'The seed stores the help downloads before publishing them, which requires OBJECT_STORAGE_ENDPOINT, ' +
        'OBJECT_STORAGE_ACCESS_KEY_ID and OBJECT_STORAGE_SECRET_ACCESS_KEY.',
    );
  }
  return new S3ObjectStorage({ endpoint, region, bucket, accessKeyId, secretAccessKey });
}

/**
 * Entrypoint for `pnpm --filter @easyesg/api config:seed`.
 *
 * Connects as `esg_app` rather than the migration owner: publishing configuration is an ordinary
 * application write (the admin console does the same through the API), and the migration owner's
 * credentials are not available to a runtime process by design (§7.7).
 *
 * **Then keeps S-32's energy worksheet in step with the factor set the store now holds** (task 266; §12.5.6's task-266
 * row (2), (a)), every run and whatever the loader did: the seed's own publications announce no change, so this is what
 * writes the worksheet on a fresh stack and after a release that ships a new set — and a run that changes nothing
 * publishes nothing, the same set writing the same bytes.
 */
async function main(): Promise<void> {
  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST ?? 'postgres',
    port: Number.parseInt(process.env.DB_PORT ?? '5432', 10),
    database: process.env.DB_NAME ?? 'esg',
    username: process.env.DB_USER ?? 'esg_app',
    password: process.env.DB_PASSWORD ?? '',
    synchronize: false,
    entities: [],
    applicationName: 'easyesg-config-seed',
  });

  const storage = objectStorage();
  try {
    const files = await storeSeedDownloads({
      seedDirectory: SEED_DIRECTORY,
      downloadsDirectory: downloadsDirectory(),
      storage,
    });
    for (const file of files) {
      process.stdout.write(`download ${file.file}: ${file.stored ? `stored as ${file.key}` : 'already stored'}\n`);
    }

    await dataSource.initialize();
    try {
      for (const outcome of await seedConfiguration(dataSource)) {
        const verb = outcome.published
          ? `published revision ${outcome.revision}`
          : outcome.keptOperatorEdit
            ? `kept revision ${outcome.revision}, an operator's edit`
            : 'unchanged';
        process.stdout.write(`${outcome.kind}/${outcome.scope}: ${verb}\n`);
      }

      const kept = await new KeepWorksheetInStep(
        new LatestFactorSetRepository(dataSource),
        new XlsxEnergyWorksheetWriter(),
        storage,
        new HelpDownloadSlotsRepository(dataSource, new ConfigurationPublisher(dataSource)),
      ).execute();
      process.stdout.write(`energy worksheet: ${kept.outcome}${kept.revision === null ? '' : `, revision ${kept.revision}`}\n`);
    } finally {
      await dataSource.destroy();
    }
  } finally {
    storage.onModuleDestroy();
  }
}

void main();
