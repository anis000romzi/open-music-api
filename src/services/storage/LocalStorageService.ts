import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';
import { IStorageService, FileMeta } from '../interfaces/IStorageService';

export class LocalStorageService implements IStorageService {
  private _folder: string;

  private _publicUrl?: string;

  /**
   * @param folder Directory the files are written to.
   * @param publicUrl URL the folder is served at. When given, writeFile
   * returns the file's full URL instead of its bare filename.
   */
  constructor(folder: string, publicUrl?: string) {
    this._folder = folder;
    this._publicUrl = publicUrl?.replace(/\/+$/, '');

    if (!fs.existsSync(folder)) {
      fs.mkdirSync(folder, { recursive: true });
    }
  }

  writeFile(file: Readable, meta: FileMeta): Promise<string> {
    const filename = `${+new Date()}${path.basename(meta.filename)}`;
    const fileStream = fs.createWriteStream(path.join(this._folder, filename));

    return new Promise((resolve, reject) => {
      fileStream.on('error', (error) => reject(error));
      file.pipe(fileStream);
      file.on('end', () => resolve(
        this._publicUrl
          ? `${this._publicUrl}/${encodeURIComponent(filename)}`
          : filename,
      ));
    });
  }
}
