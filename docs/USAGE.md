# Udhëzues i Përdorimit — AutoService

## Si të filloni

1. Kopjoni `.env.example` në `.env` dhe përshtatni URL-të (MongoDB, Redis, S3, SMTP)
2. Sigurohuni që MongoDB dhe Redis janë duke u ekzekutuar lokalisht
3. Në `backend`: `npm install`, `npm run db:indexes`, `npm run db:seed`, `npm run dev`
4. Në `frontend`: `npm install`, `npm run dev`
5. Hapni aplikacionin: http://localhost:5174

## Llogaritë e provës

| Roli | Email | Fjalëkalimi |
|------|-------|-------------|
| Administrator | admin@autoservice.al | Admin12345! |
| Operator | operator@autoservice.al | Op12345! |
| Klient | klient@example.com | Klient12345! |

## Funksionalitetet kryesore

- **Katalogu** — kërkoni dhe blini pjesë këmbimi
- **Shporta** — shtoni produkte dhe llogaritni transportin automatikisht
- **Porositë** — ndiqni statusin e porosive tuaja
- **Takimet** — rezervoni shërbime në qendrat tona
- **Administrimi** — menaxhoni pjesët, stokun, zonat e transportit dhe çelësat API

## API publike B2B

Përdorni çelësin `ak_test_seed_demo_key_0001` në header `X-API-Key`.

Shembull:
```
GET http://localhost:3000/public/v1/parts/BRK-0123/price?qty=2
```

## Mbështetje

Për probleme teknike, kontaktoni ekipin e zhvillimit.
