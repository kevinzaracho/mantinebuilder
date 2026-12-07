import {
  clear,
  del,
  delMany,
  entries,
  get,
  getMany,
  keys,
  set,
  setMany,
  update,
  values,
} from "idb-keyval";

const databaseLocal = {
  get: get,
  getMany: getMany,
  set: set,
  setMany: setMany,
  update: update,
  delete: del,
  deleteMany: delMany,
  clear: clear,
  entries: entries,
  keys: keys,
  values: values,
};

// someday we will have a remote database

export { databaseLocal as database };
