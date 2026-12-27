import fs from 'fs/promises';
import fsSync from 'fs';
import os from 'os';
import path from 'path';
import { acbAssetPipelines, bgmAssetPipelines, imageAssetPipelines, videoAssetPipelines } from './pipeline-manifest.js';
import { processGenericImageAssets, runCommand } from './fetch-assets';

const PYENV_PYTHON311 = path.join(os.homedir(), '.pyenv', 'versions', '3.11.10', 'bin', 'python3.11');
const HASU_PYTHON =
  process.env.HASU_PYTHON || (fsSync.existsSync(PYENV_PYTHON311) ? PYENV_PYTHON311 : 'python3.11');
const selectedPipelineKeys = new Set(Bun.argv.slice(2));
const IMAGE_ASSET_CONCURRENCY = Math.max(1, Number(process.env.SHARED_ASSET_CONCURRENCY ?? 1));

function normalizeProcessedName(value: string) {
  return value.replace(/\.[^.]+$/, '').replace(/@.*$/, '').replace(/^_+/, '').toLowerCase();
}

async function processWithConcurrency<T>(items: T[], concurrency: number, worker: (item: T) => Promise<void>) {
  let index = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (index < items.length) {
      const item = items[index++];
      await worker(item);
    }
  });

  await Promise.all(workers);
}

export async function fetchSharedAssets() {
  const projectRoot = process.cwd();
  const appDataRoot = path.join(projectRoot, 'data');
  const tmpBaseDir = path.join(appDataRoot, 'tmp_shared_assets_processing');
  const dbSqlitePath = path.join(projectRoot, '../', 'data', 'db.sqlite3');

  function shouldProcessImageAsset(
    assetConfig: (typeof imageAssetPipelines)[number],
    assetFilename: string
  ) {
    if (
      assetConfig.key === 'character-profile-base' &&
      assetFilename.startsWith('image_prof_data_chara_season_')
    ) {
      return false;
    }

    if (
      assetConfig.key === 'story-monthly-covers' &&
      assetFilename.startsWith('image_record_monthly_part_')
    ) {
      return false;
    }

    return true;
  }

  async function fetchAndProcessSpecificAssets(assetConfig: (typeof imageAssetPipelines)[number]) {
    const { key, pattern, logPrefix, localDir } = assetConfig;
    const destDir = path.join(projectRoot, localDir);
    await fs.mkdir(destDir, { recursive: true });

    const existingFiles = new Set<string>();
    try {
      const destFiles = await fs.readdir(destDir);
      destFiles.forEach((file) => {
        const baseName = path.basename(file, path.extname(file));
        existingFiles.add(baseName);
        existingFiles.add(normalizeProcessedName(baseName));
      });
    } catch {}

    const fetchedAssetsDir = path.join(tmpBaseDir, `fetched_raw_assets_${key}`);
    await fs.mkdir(fetchedAssetsDir, { recursive: true });

    console.log(`Fetching assets matching pattern: ${pattern} to ${fetchedAssetsDir}...`);
    await runCommand(
      HASU_PYTHON,
      ['-m', 'silverwind.tool.get_assets', '-p', 'android', dbSqlitePath, fetchedAssetsDir, pattern],
      path.join(projectRoot, '../hasu_tools'),
      logPrefix
    );

    const fetchedFiles = await fs.readdir(fetchedAssetsDir);
    const filesToProcess: string[] = [];
    let skipped = 0;

    for (const assetFilename of fetchedFiles) {
      if (!shouldProcessImageAsset(assetConfig, assetFilename)) {
        continue;
      }

      const baseAssetName = assetFilename.replace(/\.[^.]+$/, '');
      const assetExt = path.extname(assetFilename).slice(1);
      if (assetExt && assetExt !== assetConfig.sourceExt) {
        continue;
      }

      if (existingFiles.has(baseAssetName)) {
        skipped++;
        continue;
      }

      if (existingFiles.has(normalizeProcessedName(baseAssetName))) {
        skipped++;
        continue;
      }

      filesToProcess.push(assetFilename);
    }

    let processed = 0;
    await processWithConcurrency(filesToProcess, IMAGE_ASSET_CONCURRENCY, async (assetFilename) => {
      await processGenericImageAssets(
        assetFilename,
        fetchedAssetsDir,
        destDir,
        tmpBaseDir,
        projectRoot,
        `${key}-${assetFilename}`
      );
      processed++;
    });

    console.log(`${key} assets summary: ${processed} processed, ${skipped} skipped`);
    await fs.rm(fetchedAssetsDir, { recursive: true, force: true });
  }

  async function fetchAndProcessStoryVoices(assetConfig: (typeof acbAssetPipelines)[number]) {
    const voiceDestDir = path.join(projectRoot, assetConfig.localDir);
    await fs.mkdir(voiceDestDir, { recursive: true });

    const processedAcbPrefixes = new Set<string>();
    try {
      const destFiles = await fs.readdir(voiceDestDir);
      for (const file of destFiles) {
        if (!file.endsWith('.webm')) continue;
        const baseName = path.basename(file, '.webm');
        processedAcbPrefixes.add(baseName.replace(/_\d{4}_.*$/, ''));
      }
    } catch {}

    const fetchedAssetsDir = path.join(tmpBaseDir, `fetched_raw_assets_${assetConfig.key}`);
    await fs.mkdir(fetchedAssetsDir, { recursive: true });

    await runCommand(
      HASU_PYTHON,
      ['-m', 'silverwind.tool.get_assets', '-p', 'android', dbSqlitePath, fetchedAssetsDir, assetConfig.pattern],
      path.join(projectRoot, '../hasu_tools'),
      assetConfig.logPrefix
    );

    const fetchedFiles = await fs.readdir(fetchedAssetsDir);
    const toProcess = fetchedFiles.filter((file) => {
      const baseAssetName = file.replace(/\.[^.]+$/, '');
      return !processedAcbPrefixes.has(baseAssetName);
    });

    for (const voiceAssetFilename of toProcess) {
      const baseAssetName = voiceAssetFilename.replace(/\.[^.]+$/, '');
      const voiceAssetSourcePath = path.join(fetchedAssetsDir, voiceAssetFilename);
      const tmpVoiceProcessingDir = path.join(tmpBaseDir, `processing_voice_${baseAssetName}`);

      try {
        await fs.mkdir(tmpVoiceProcessingDir, { recursive: true });
        await fs.copyFile(voiceAssetSourcePath, path.join(tmpVoiceProcessingDir, voiceAssetFilename));

        await runCommand(
          HASU_PYTHON,
          ['-m', 'silverwind.tool.acb', tmpVoiceProcessingDir],
          path.join(projectRoot, '../hasu_tools'),
          `[ACBDecrypt-${baseAssetName}]`
        );

        const voiceOutDir = path.join(tmpVoiceProcessingDir, 'out');
        const voiceFiles = await fs.readdir(voiceOutDir);
        for (const file of voiceFiles) {
          const destFilePath = path.join(
            voiceDestDir,
            `${path.basename(file, path.extname(file))}.webm`
          );

          try {
            await fs.access(destFilePath);
            continue;
          } catch {}

          await runCommand('ffmpeg', [
            '-i',
            path.join(voiceOutDir, file),
            '-c:a',
            'libopus',
            '-b:a',
            assetConfig.audioBitrate ?? '96k',
            '-n',
            destFilePath
          ]);
        }

        await fs.rm(tmpVoiceProcessingDir, { recursive: true, force: true });
      } catch (error) {
        console.warn(
          `Failed to process voice asset ${voiceAssetFilename}: ${(error as Error).message}`
        );
      }
    }

    await fs.rm(fetchedAssetsDir, { recursive: true, force: true });
  }

  async function fetchAndProcessBgm(assetConfig: (typeof bgmAssetPipelines)[number]) {
    const bgmDestDir = path.join(projectRoot, assetConfig.localDir);
    await fs.mkdir(bgmDestDir, { recursive: true });

    const existingFiles = new Set<string>();
    try {
      const destFiles = await fs.readdir(bgmDestDir);
      for (const file of destFiles) {
        if (path.extname(file).slice(1) !== assetConfig.outputExt) continue;
        existingFiles.add(path.basename(file, path.extname(file)));
      }
    } catch {}

    const fetchedAssetsDir = path.join(tmpBaseDir, `fetched_raw_assets_${assetConfig.key}`);
    await fs.mkdir(fetchedAssetsDir, { recursive: true });

    await runCommand(
      HASU_PYTHON,
      ['-m', 'silverwind.tool.get_assets', '-p', 'android', dbSqlitePath, fetchedAssetsDir, assetConfig.pattern],
      path.join(projectRoot, '../hasu_tools'),
      assetConfig.logPrefix
    );

    const fetchedFiles = await fs.readdir(fetchedAssetsDir);
    const acbFiles = fetchedFiles.filter((file) => path.extname(file).slice(1) === assetConfig.sourceExt);
    const toProcess = acbFiles.filter((file) => !existingFiles.has(file.replace(/\.[^.]+$/, '')));
    let processed = 0;

    await processWithConcurrency(toProcess, IMAGE_ASSET_CONCURRENCY, async (acbFile) => {
      const baseAssetName = acbFile.replace(/\.[^.]+$/, '');
      const tmpBgmProcessingDir = path.join(tmpBaseDir, `processing_bgm_${baseAssetName}`);

      try {
        await fs.mkdir(tmpBgmProcessingDir, { recursive: true });
        await fs.copyFile(path.join(fetchedAssetsDir, acbFile), path.join(tmpBgmProcessingDir, acbFile));

        const awbFile = `${baseAssetName}.awb`;
        if (fetchedFiles.includes(awbFile)) {
          await fs.copyFile(path.join(fetchedAssetsDir, awbFile), path.join(tmpBgmProcessingDir, awbFile));
        }

        await runCommand(
          HASU_PYTHON,
          ['-m', 'silverwind.tool.acb', tmpBgmProcessingDir],
          path.join(projectRoot, '../hasu_tools'),
          `[ACBDecrypt-${baseAssetName}]`
        );

        const bgmOutDir = path.join(tmpBgmProcessingDir, 'out');
        const outputFiles = (await fs.readdir(bgmOutDir)).filter((file) => /\.(wav|hca)$/i.test(file));

        for (const file of outputFiles) {
          const outputBaseName =
            outputFiles.length === 1
              ? baseAssetName
              : `${baseAssetName}_${path.basename(file, path.extname(file))}`;
          const destFilePath = path.join(bgmDestDir, `${outputBaseName}.${assetConfig.outputExt}`);

          try {
            await fs.access(destFilePath);
            continue;
          } catch {}

          const codecArgs =
            assetConfig.outputExt === 'mp3'
              ? ['-c:a', 'libmp3lame', '-b:a', '192k']
              : ['-c:a', 'pcm_s16le'];

          await runCommand('ffmpeg', [
            '-i',
            path.join(bgmOutDir, file),
            ...codecArgs,
            '-n',
            destFilePath
          ]);
        }

        processed++;
      } catch (error) {
        console.warn(`Failed to process BGM asset ${acbFile}: ${(error as Error).message}`);
      } finally {
        await fs.rm(tmpBgmProcessingDir, { recursive: true, force: true });
      }
    });

    console.log(`${assetConfig.key} assets summary: ${processed} processed, ${acbFiles.length - toProcess.length} skipped`);
    await fs.rm(fetchedAssetsDir, { recursive: true, force: true });
  }

  async function fetchAndProcessVideo(assetConfig: (typeof videoAssetPipelines)[number]) {
    const videoDestDir = path.join(projectRoot, assetConfig.localDir);
    await fs.mkdir(videoDestDir, { recursive: true });

    const existingFiles = new Set<string>();
    try {
      const destFiles = await fs.readdir(videoDestDir);
      for (const file of destFiles) {
        if (path.extname(file).slice(1) !== assetConfig.outputExt) continue;
        existingFiles.add(path.basename(file, path.extname(file)));
      }
    } catch {}

    const fetchedAssetsDir = path.join(tmpBaseDir, `fetched_raw_assets_${assetConfig.key}`);
    await fs.mkdir(fetchedAssetsDir, { recursive: true });

    await runCommand(
      HASU_PYTHON,
      ['-m', 'silverwind.tool.get_assets', '-p', 'android', dbSqlitePath, fetchedAssetsDir, assetConfig.pattern],
      path.join(projectRoot, '../hasu_tools'),
      assetConfig.logPrefix
    );

    const fetchedFiles = await fs.readdir(fetchedAssetsDir);
    const sourceFiles = fetchedFiles.filter((file) => path.extname(file).slice(1) === assetConfig.sourceExt);
    const toProcess = sourceFiles.filter((file) => !existingFiles.has(file.replace(/\.[^.]+$/, '')));
    let processed = 0;

    await processWithConcurrency(toProcess, 1, async (videoFile) => {
      const baseAssetName = videoFile.replace(/\.[^.]+$/, '');
      const sourcePath = path.join(fetchedAssetsDir, videoFile);
      const destPath = path.join(videoDestDir, `${baseAssetName}.${assetConfig.outputExt}`);

      try {
        if (assetConfig.sourceExt === 'mp4') {
          await fs.copyFile(sourcePath, destPath);
          processed++;
        } else {
          const tmpVideoProcessingDir = path.join(tmpBaseDir, `processing_video_${baseAssetName}`);
          await fs.mkdir(tmpVideoProcessingDir, { recursive: true });

          try {
            await runCommand(
              HASU_PYTHON,
              [
                path.join(projectRoot, '../tools/PyCriUsm/main.py'),
                sourcePath,
                '-o',
                tmpVideoProcessingDir,
                '-f',
                assetConfig.outputExt
              ],
              projectRoot,
              `[VideoDecrypt-${baseAssetName}]`
            );

            const outputFiles = (await fs.readdir(tmpVideoProcessingDir)).filter((file) => file.endsWith(`.${assetConfig.outputExt}`));
            const outputFile = outputFiles[0];
            if (outputFile) {
              await fs.rename(path.join(tmpVideoProcessingDir, outputFile), destPath);
              processed++;
            }
          } finally {
            await fs.rm(tmpVideoProcessingDir, { recursive: true, force: true });
          }
        }
      } catch (error) {
        console.warn(`Failed to process video asset ${videoFile}: ${(error as Error).message}`);
      }
    });

    console.log(`${assetConfig.key} assets summary: ${processed} processed, ${sourceFiles.length - toProcess.length} skipped`);
    await fs.rm(fetchedAssetsDir, { recursive: true, force: true });
  }

  try {
    for (const assetConfig of imageAssetPipelines) {
      if (selectedPipelineKeys.size && !selectedPipelineKeys.has(assetConfig.key)) {
        continue;
      }

      await fetchAndProcessSpecificAssets(assetConfig);
    }

    for (const assetConfig of acbAssetPipelines) {
      if (selectedPipelineKeys.size && !selectedPipelineKeys.has(assetConfig.key)) {
        continue;
      }

      await fetchAndProcessStoryVoices(assetConfig);
    }

    for (const assetConfig of bgmAssetPipelines) {
      if (selectedPipelineKeys.size && !selectedPipelineKeys.has(assetConfig.key)) {
        continue;
      }

      await fetchAndProcessBgm(assetConfig);
    }

    for (const assetConfig of videoAssetPipelines) {
      if (selectedPipelineKeys.size && !selectedPipelineKeys.has(assetConfig.key)) {
        continue;
      }

      await fetchAndProcessVideo(assetConfig);
    }
  } finally {
    await fs.rm(tmpBaseDir, { recursive: true, force: true });
  }
}

await fetchSharedAssets();
