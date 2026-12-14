export type UserEmailVerifyOutputDTO = {
  token: {
    id: string;
    content: string;
  };
  refreshToken: {
    id: string;
    content: string;
  };
};
