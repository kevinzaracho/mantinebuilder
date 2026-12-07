type AnyObject = Record<string, unknown>;

/**
 * Realiza un merge profundo inmutable de cualquier cantidad de objetos.
 * Ningún objeto original es modificado.
 */
export function deepMerge<T extends AnyObject[]>(...objects: T): T[number] {
  return objects.reduce<AnyObject>((acc, obj) => {
    const result: AnyObject = { ...acc };

    for (const key in obj) {
      if (!Object.prototype.hasOwnProperty.call(obj, key)) continue;

      const sourceValue = obj[key];
      const targetValue = result[key];

      if (isObject(sourceValue) && isObject(targetValue)) {
        result[key] = deepMerge(targetValue as AnyObject, sourceValue as AnyObject);
      } else {
        result[key] = cloneValue(sourceValue);
      }
    }

    return result;
  }, {});
}

function isObject(value: unknown): value is AnyObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cloneValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((v) => cloneValue(v));
  }

  if (isObject(value)) {
    const result: AnyObject = {};
    for (const key in value) {
      if (Object.prototype.hasOwnProperty.call(value, key)) {
        result[key] = cloneValue(value[key]);
      }
    }
    return result;
  }

  return value;
}
