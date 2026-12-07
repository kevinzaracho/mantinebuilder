---
description: 'Component naming and structure conventions for React components.'
applyTo: '**/*.tsx'
---

# Convenciones para componentes

## Nomenclatura de archivos

Todos los componentes deben usar **PascalCase** para el nombre del archivo:

```
✅ ComponenteQueHaceTalCosa.tsx
✅ ProductCard.tsx
✅ UserProfileHeader.tsx

❌ componente-que-hace-tal-cosa.tsx
❌ userProfileHeader.tsx
❌ product_card.tsx
```

## Un componente por archivo

Cada archivo debe exportar **un solo componente** para evitar problemas con Fast Refresh de React/Vite:

```tsx
// ✅ Correcto
export function ProductCard() {
  return <div>...</div>;
}
```

```tsx
// ❌ Evitar múltiples exports de componentes
export function ProductCard() { ... }
export function ProductCardHeader() { ... }
export function ProductCardFooter() { ... }
```

Si necesitás subcomponentes, **crealos en archivos separados**. Esto facilita:

- La búsqueda por nombre de archivo
- El descubrimiento del código existente
- La reusabilidad futura
- El testing aislado

```
// ✅ Estructura recomendada
ProductCard/
├── ProductCard.tsx
├── ProductCardHeader.tsx
└── ProductCardFooter.tsx

// O directamente en la misma carpeta si son pocos
components/
├── ProductCard.tsx
├── ProductCardHeader.tsx
└── ProductCardFooter.tsx
```

```tsx
// ProductCard.tsx
import { ProductCardHeader } from "./ProductCardHeader";

export function ProductCard() {
  return (
    <div>
      <ProductCardHeader />
      ...
    </div>
  );
}
```
