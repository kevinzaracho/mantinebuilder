# Mutaciones Optimísticas

Guía para implementar mutaciones optimísticas en el cliente.

## Infraestructura

| Archivo | Uso |
|---------|-----|
| `@shared/types/optimistic` | Tipo `WithOptimisticFlag<T>` |
| `@lib/mutations/createOptimisticMutation.ts` | Helper `generateTempId()` |
| `@lib/query-keys.ts` | Constantes de query keys |

## Patrón Base

```typescript
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { generateTempId } from "@lib/mutations/createOptimisticMutation";
import type { WithOptimisticFlag } from "@shared/types/optimistic";

export function useMutationExample() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data) => apiPost("/endpoint", data),

    onMutate: async (variables) => {
      // 1. Cancelar queries en vuelo
      await queryClient.cancelQueries({ queryKey: ["key"] });

      // 2. Snapshot para rollback
      const previous = queryClient.getQueryData(["key"]);

      // 3. Actualizar cache optimísticamente
      queryClient.setQueryData(["key"], (old) => /* nuevo valor */);

      // 4. Retornar contexto para rollback
      return { previous };
    },

    onError: (_error, _variables, context) => {
      // Rollback al estado anterior
      if (context?.previous) {
        queryClient.setQueryData(["key"], context.previous);
      }
    },

    onSuccess: (data, _variables, context) => {
      // Reemplazar temp ID con ID real (si aplica)
    },

    onSettled: () => {
      // Invalidar para sincronizar con servidor
      queryClient.invalidateQueries({ queryKey: ["key"] });
    },
  });
}
```

## Cuándo Usar

| Operación | Optimístico | Razón |
|-----------|-------------|-------|
| Rename | ✅ Sí | Alta probabilidad de éxito, rollback simple |
| Create | ⚠️ Con temp ID | Usar `generateTempId()`, reemplazar en onSuccess |
| Delete | ⚠️ Depende | Si tiene cascadas complejas, mejor no |
| Update simple | ✅ Sí | Como rename |

## Para Crear con ID Temporal

```typescript
onMutate: async ({ name }) => {
  const tempId = generateTempId();
  
  const optimisticItem: WithOptimisticFlag<Item> = {
    id: tempId,
    name,
    _isOptimistic: true,
    _tempId: tempId,
  };

  queryClient.setQueryData(["items"], (old = []) => [...old, optimisticItem]);
  return { previous, tempId };
},

onSuccess: (data, _, context) => {
  // Reemplazar temp con real
  queryClient.setQueryData(["items"], (old = []) =>
    old.map((item) =>
      "_tempId" in item && item._tempId === context?.tempId
        ? { id: data.id, name: data.name }
        : item
    )
  );
},
```

## Hooks Existentes

| Hook | Archivo |
|------|---------|
| `useMutationCreateProject`, `useMutationRenameProject` | `features/projects/api/mutationsProjects.ts` |
| `useMutationCreatePage`, `useMutationUpdatePage`, `useMutationDeletePage` | `features/pages/api/mutationsPages.ts` |
| `useMutationCreateTheme`, `useMutationRenameTheme`, `useMutationDeleteTheme`, `useMutationSetCurrentTheme`, `useMutationUpdateThemeJson` | `features/projects/api/mutationsThemes.ts` |
| `useMutationCreatePreview`, `useMutationDeletePreview`, `useMutationUpdatePreview` | `features/pages/api/previewApi.ts` |

## Reglas

1. **Siempre cancelar queries** antes de modificar el cache
2. **Siempre guardar snapshot** para rollback en onError
3. **Siempre invalidar en onSettled** para sync final con servidor
4. **No navegar a temp IDs** hasta confirmar con servidor
5. **Evitar optimistic en cascadas** (delete project con muchas dependencias)
