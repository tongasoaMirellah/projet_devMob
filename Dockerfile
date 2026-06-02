FROM node:24-slim

WORKDIR /usr/src/app

# On copie tout (y compris ton node_modules local qui fonctionne enfin)
COPY . .

COPY .en[v] ./

EXPOSE 5000

CMD [ "node", "index.js" ]