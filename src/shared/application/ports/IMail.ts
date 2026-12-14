import Stream from 'stream';
import { Email } from '#shared/domain/value-objects/Email.js';

export type TMailSend = {
  to: Email[];
  subject?: string;
  text?: string;
  html?: string | Buffer<ArrayBufferLike> | Stream.Readable;
};

export interface IMail {
  send(input: TMailSend): Promise<void>;
}
