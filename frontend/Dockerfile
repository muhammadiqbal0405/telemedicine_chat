FROM node:22-alpine AS builder

WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install

ARG VITE_API_BASE_URL=/api/v1
ARG VITE_WS_URL=
ARG VITE_DEFAULT_CHAT_MODE=hybrid

ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_WS_URL=$VITE_WS_URL
ENV VITE_DEFAULT_CHAT_MODE=$VITE_DEFAULT_CHAT_MODE

COPY . .
RUN npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
