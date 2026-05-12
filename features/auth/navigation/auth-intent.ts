let redirectPath: string | null = null;

export const authIntent = {
  set(path: string) {
    redirectPath = path;
  },

  consume(): string | null {
    const path = redirectPath;
    redirectPath = null;
    return path;
  },

  has() {
    return !!redirectPath;
  },

  clear() {
    redirectPath = null;
  },
};
