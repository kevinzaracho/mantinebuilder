# Landing Pages Roadmap — SEO & Marketing

Plan para construir las páginas faltantes en `example.com`.

---

## 📋 Páginas a Crear

### Prioridad Alta (Core Marketing)

| Página | Ruta | Descripción | Estimación |
|--------|------|-------------|------------|
| **Features** | `/features` | Showcase de funcionalidades principales (theme editor, page builder, export, etc.) | 2-3 días |
| **Pricing** | `/pricing` | Planes, precios, comparación de features | 1-2 días |

### Prioridad Media (Confianza & Legal)

| Página | Ruta | Descripción | Estimación |
|--------|------|-------------|------------|
| **Terms of Service** | `/terms` | Términos y condiciones de uso | 1 día |
| **Privacy Policy** | `/privacy` | Política de privacidad (GDPR, cookies, etc.) | 1 día |
| **Contact** | `/contact` | Formulario de contacto o info de soporte | 0.5 días |

### Prioridad Baja (Growth & Content)

| Página | Ruta | Descripción | Estimación |
|--------|------|-------------|------------|
| **Blog** | `/blog` | Artículos, tutoriales, updates | 3-5 días (+ CMS) |
| **Changelog** | `/changelog` | Historial de versiones y features nuevas | 1-2 días |
| **Docs** | `/docs` | Documentación de uso (puede linkearse externa) | 2-5 días |

---

## 🏗️ Implementación Técnica

### Estructura de Archivos

```
apps/landing/src/
├── pages/
│   ├── landing/          # ✅ Existe (home)
│   ├── review/           # ✅ Existe
│   ├── features/         # 🆕 Crear
│   │   └── index.tsx
│   ├── pricing/          # 🆕 Crear
│   │   └── index.tsx
│   ├── terms/            # 🆕 Crear
│   │   └── index.tsx
│   ├── privacy/          # 🆕 Crear
│   │   └── index.tsx
│   ├── contact/          # 🆕 Crear
│   │   └── index.tsx
│   ├── blog/             # 🆕 Crear (futuro)
│   │   └── index.tsx
│   ├── changelog/        # 🆕 Crear (futuro)
│   │   └── index.tsx
│   └── index.ts          # Exportar todas
```

### Rutas en App.tsx

```tsx
<Routes>
  <Route path="/" element={<LandingPage />} />
  <Route path="/review" element={<ReviewPage />} />
  <Route path="/features" element={<FeaturesPage />} />
  <Route path="/pricing" element={<PricingPage />} />
  <Route path="/terms" element={<TermsPage />} />
  <Route path="/privacy" element={<PrivacyPage />} />
  <Route path="/contact" element={<ContactPage />} />
  <Route path="/blog" element={<BlogPage />} />
  <Route path="/changelog" element={<ChangelogPage />} />
</Routes>
```

### SEO por Página

Cada página debe tener su propio `<Helmet>` o mecanismo de meta tags:

```tsx
import { Helmet } from 'react-helmet-async';

export function FeaturesPage() {
  return (
    <>
      <Helmet>
        <title>Features — Mantine Builder</title>
        <meta name="description" content="Explore Mantine Builder's features: visual theme editor, drag-and-drop page builder, code export, and more." />
        <link rel="canonical" href="https://example.com/features" />
        <meta property="og:title" content="Features — Mantine Builder" />
        <meta property="og:description" content="Explore Mantine Builder's features..." />
        <meta property="og:url" content="https://example.com/features" />
      </Helmet>
      {/* Page content */}
    </>
  );
}
```

---

## 📝 Contenido por Página

### Features (`/features`)

**Secciones sugeridas:**
1. Hero con headline
2. Theme Editor — Visual customization
3. Page Builder — Drag & drop components
4. Code Export — Clean, production-ready code
5. Preview & Share — Links públicos
6. Templates — Starter templates
7. CTA final

### Pricing (`/pricing`)

**Estructura:**
1. Headline
2. Pricing cards (Free / Pro / Enterprise?)
3. Feature comparison table
4. FAQ de pricing
5. CTA

### Terms (`/terms`)

**Secciones legales estándar:**
- Acceptance of terms
- Description of service
- User accounts
- Intellectual property
- Limitation of liability
- Termination
- Governing law

### Privacy (`/privacy`)

**Secciones GDPR-friendly:**
- Information we collect
- How we use information
- Data storage and security
- Third-party services
- Cookies
- Your rights
- Contact

### Contact (`/contact`)

**Opciones:**
- Email de soporte
- Formulario simple (nombre, email, mensaje)
- Links a redes sociales / Discord / GitHub

---

## 🗺️ Sitemap Final

Una vez creadas todas las páginas, actualizar `sitemap.xml`:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://example.com/</loc>
    <lastmod>2026-01-23</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>https://example.com/features</loc>
    <lastmod>2026-01-23</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>https://example.com/pricing</loc>
    <lastmod>2026-01-23</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>https://example.com/terms</loc>
    <lastmod>2026-01-23</lastmod>
    <changefreq>yearly</changefreq>
    <priority>0.3</priority>
  </url>
  <url>
    <loc>https://example.com/privacy</loc>
    <lastmod>2026-01-23</lastmod>
    <changefreq>yearly</changefreq>
    <priority>0.3</priority>
  </url>
  <url>
    <loc>https://example.com/contact</loc>
    <lastmod>2026-01-23</lastmod>
    <changefreq>yearly</changefreq>
    <priority>0.5</priority>
  </url>
  <url>
    <loc>https://example.com/blog</loc>
    <lastmod>2026-01-23</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>
  </url>
  <url>
    <loc>https://example.com/changelog</loc>
    <lastmod>2026-01-23</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.6</priority>
  </url>
</urlset>
```

---

## 🚀 Orden de Ejecución Recomendado

### Fase 1 — Core (1 semana)
1. [ ] Crear `/features`
2. [ ] Crear `/pricing`
3. [ ] Actualizar navegación/header con links

### Fase 2 — Legal (2-3 días)
4. [ ] Crear `/terms`
5. [ ] Crear `/privacy`
6. [ ] Agregar links en footer

### Fase 3 — Engagement (1 semana)
7. [ ] Crear `/contact`
8. [ ] Crear `/changelog` (puede ser estático inicialmente)

### Fase 4 — Content (ongoing)
9. [ ] Setup de blog (MDX, CMS, o similar)
10. [ ] Documentación

---

## 🔧 Dependencias Sugeridas

```bash
# Para meta tags dinámicos por página
pnpm add react-helmet-async

# Para blog/docs con MDX (opcional)
pnpm add @mdx-js/react @mdx-js/rollup
```

---

## 📊 Métricas de Éxito

- [ ] Todas las páginas core indexadas en Google (verificar con `site:example.com`)
- [ ] Core Web Vitals en verde (LCP < 2.5s, INP < 200ms, CLS < 0.1)
- [ ] Rich results en Google para SoftwareApplication
- [ ] Social cards funcionando en Twitter/LinkedIn/Slack

---

## Notas

- **i18n**: Las páginas ya usan i18next. Asegurar que todo el contenido tenga traducciones en/es.
- **SEO dinámico**: Por ahora no hay SSR, así que los meta tags se manejan client-side con react-helmet.
- **Futura mejora**: Considerar migrar landing a Astro/Next.js para SSG y mejor SEO.
