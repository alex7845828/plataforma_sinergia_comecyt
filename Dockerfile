FROM node:22-bookworm-slim
ENV NODE_ENV=production
ENV AGORA_HOST=0.0.0.0
WORKDIR /app/Comecyt/Comecyt/Backend

COPY Comecyt/Comecyt/Backend/package*.json ./
RUN npm ci --omit=dev

COPY Comecyt/Comecyt/Backend/ ./
COPY Comecyt/Comecyt/RedesSociales/Comecyt/RedesSociales/src/curso/catalogo.json \
     Comecyt/Comecyt/RedesSociales/Comecyt/RedesSociales/src/curso/materialTutor.json \
     Comecyt/Comecyt/RedesSociales/Comecyt/RedesSociales/src/curso/repasoModulos.json \
     Comecyt/Comecyt/RedesSociales/Comecyt/RedesSociales/src/curso/simuladoresRepaso.json \
     /app/Comecyt/Comecyt/RedesSociales/Comecyt/RedesSociales/src/curso/

CMD ["node", "index.js"]
