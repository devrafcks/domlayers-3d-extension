/** Preferências em memória: a página de demonstração não grava nada. */
export const storage = {
  defineItem<T>(_key: string, { fallback }: { fallback: T }) {
    let value = fallback;
    return {
      getValue: () => Promise.resolve(value),
      setValue: (next: T) => {
        value = next;
        return Promise.resolve();
      },
    };
  },
};
