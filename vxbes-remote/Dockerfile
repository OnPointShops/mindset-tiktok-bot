# VXBES Hub als Container (Raspberry Pi, NAS, Server).
# Start: docker run -d --name vxbes --network host -v vxbes:/data --restart unless-stopped vxbes/hub
# --network host ist nötig: Gerätesuche und Wake-on-LAN brauchen Rundrufe ins Heimnetz.
FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install --omit=dev --no-audit --no-fund
COPY hub ./hub
COPY app ./app
ENV VXBES_DATA=/data PORT=8787
VOLUME /data
EXPOSE 8787
USER node
CMD ["node", "hub/server.js"]
