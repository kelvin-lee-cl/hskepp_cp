FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY server.js ./
COPY HSKEPP_IW_Control_Logic.html HSKEPP_IW_Control_Logic_SVG.html HSKEPP_PST_Control_Logic_SVG.html ./

ENV NODE_ENV=production
ENV PORT=3847
ENV HOST=0.0.0.0

EXPOSE 3847

CMD ["node", "server.js"]