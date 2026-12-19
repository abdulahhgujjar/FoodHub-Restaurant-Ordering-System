// Shared schema options: send "id" to the browser instead of Mongo's "_id",
// and never send password hashes or order access keys.
export const schemaOptions = {
  timestamps: true,
  toJSON: {
    transform(doc, json) {
      json.id = String(json._id);
      delete json._id;
      delete json.__v;
      delete json.passwordHash;
      delete json.accessKey;
      return json;
    },
  },
};
