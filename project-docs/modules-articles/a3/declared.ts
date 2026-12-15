// The import of the post's second sample with its columns declared, as the
// post's listing has it. The screenshot script and the script that produces
// the post's quoted messages both put it into the sample's program.

export const PLAIN_IMPORT = 'import stars from "./data/stars.csv";';

export const DECLARED_IMPORT = `import stars from "./data/stars.csv" with {
  columns: [
    { key: "name", type: String },
    { key: "ra", type: Number },
    { key: "dec", type: Number },
    { key: "mag", type: Number }
  ]
};`;
