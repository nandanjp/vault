export const PORT = Number(process.env.PORT ?? 8080);

/** The build this process was made from. Step 2 injects the image's git SHA. */
export const BUILD_VERSION = process.env.BUILD_VERSION ?? "dev";
