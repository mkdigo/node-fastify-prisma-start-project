type TConstructorInput = {
  id: string;
  user_id: string;
  session_id: string;
  is_banned: boolean;
  expires_at: Date;
};

export class Token {
  public id: string;
  public user_id: string;
  public session_id: string;
  public is_banned: boolean;
  public expires_at: Date;

  constructor(input: TConstructorInput) {
    this.id = input.id;
    this.user_id = input.user_id;
    this.session_id = input.session_id;
    this.is_banned = input.is_banned;
    this.expires_at = input.expires_at;
  }
}
