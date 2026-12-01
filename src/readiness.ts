let ready = true;

/** Whether this pod should receive traffic. Reflects only this process. */
export const isReady = (): boolean => ready;

export const beginDraining = (): void => {
  ready = false;
};
