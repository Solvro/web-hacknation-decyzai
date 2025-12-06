# Agent Instructions

## Code Quality
- Always run `pnpm lint` (biome) after finishing a task and fix any issues
- Create one component per file
- Do not create ui in /app folder do it in /features/{feature}/components instead

## git flow
- never stage nor commit anything by yourself

## React Query & Data Fetching
- Always use React Query (`@tanstack/react-query`) for data fetching, mutations, and caching
- Separate each query or mutation into its own hook file under `/features/{feature}/api/use-{name}.ts`

### Hook file structure example:

```
/features/documents/
  api.ts                          # API functions (fetch, create, etc.) and response types
  db.ts                           # Database schema
  hooks/
    use-debounced-search.ts       # Logic-related hooks that use API hooks + add logic (e.g. debouncing)
  api/
    use-document.ts               # Single document query
    use-documents.ts              # List documents query  
    use-create-document.ts        # Create mutation
    use-update-document.ts        # Update mutation
    use-delete-document.ts        # Delete mutation
    use-document-status.ts        # Document status polling query
```

- Query keys: Export as constants, e.g., `export const DOCUMENT_QUERY_KEY = "document";`
