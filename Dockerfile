FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# App code, diagram scripts, canonical SVGs, and revision store (server.js requires scripts/*)
COPY server.js diagram-update.html ./
COPY HSKEPP_IW_Control_Logic.html HSKEPP_IW_Control_Logic_SVG.html HSKEPP_PST_Control_Logic_SVG.html ./
COPY scripts ./scripts
COPY svg ./svg
COPY svg-versions ./svg-versions

ENV NODE_ENV=production
ENV PORT=3847
ENV HOST=0.0.0.0

EXPOSE 3847

CMD ["node", "server.js"]