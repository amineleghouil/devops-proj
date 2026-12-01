FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --chown=node:node . .
USER node
EXPOSE 5001
CMD ["npm", "start"]
