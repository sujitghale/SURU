# ----- stage-1 Build the image -----

FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./

RUN npm ci

COPY . .

RUN npm run build 

# ---- stage-2  Run the image -------
# in here i am gonna copy the build image which is in the ./dist file and run the build file

FROM node:20-alpine AS runner

WORKDIR /app

# intalling the production dependencies
COPY  package.json package-lock.json ./
RUN npm install --omit=dev

# copy the build file fromt the build stage.
COPY --from=builder /app/dist ./dist

# Environment
ENV NODE_ENV=production
ENV PORT=5000

# exposing the port app listen on
EXPOSE 5000

# staring the server
CMD [ "node", "dist/index.cjs" ]

