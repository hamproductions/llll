export type ImageAssetPipeline = {
  key: string;
  pattern: string;
  logPrefix: string;
  localDir: string;
  sourceExt: string;
  outputExt: string;
};

export type AcbAssetPipeline = {
  key: string;
  pattern: string;
  logPrefix: string;
  localDir: string;
  sourceExt: string;
  outputExt: string;
};

export type BgmAssetPipeline = {
  key: string;
  pattern: string;
  logPrefix: string;
  localDir: string;
  sourceExt: string;
  outputExt: 'wav' | 'mp3';
};

export type VideoAssetPipeline = {
  key: string;
  pattern: string;
  logPrefix: string;
  localDir: string;
  sourceExt: 'usm' | 'mp4';
  outputExt: 'webm' | 'mp4';
};

export type UploadTarget = {
  local: string;
  gcs: string;
};

export declare const imageAssetPipelines: ImageAssetPipeline[];
export declare const acbAssetPipelines: AcbAssetPipeline[];
export declare const bgmAssetPipelines: BgmAssetPipeline[];
export declare const videoAssetPipelines: VideoAssetPipeline[];
export declare const uploadTargets: UploadTarget[];
export declare const auditTargets: Array<ImageAssetPipeline | AcbAssetPipeline | BgmAssetPipeline | VideoAssetPipeline>;
