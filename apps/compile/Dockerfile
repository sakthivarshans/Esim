FROM node:20-alpine

# Install arduino-cli
RUN apk add --no-cache curl tar && \
    curl -fsSL https://raw.githubusercontent.com/arduino/arduino-cli/master/install.sh | sh && \
    arduino-cli core update-index && \
    arduino-cli core install arduino:avr

WORKDIR /app
COPY package.json ./
RUN npm install --production
COPY dist ./dist

EXPOSE 3001
CMD ["node", "dist/index.js"]
