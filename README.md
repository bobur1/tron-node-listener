# Tron USDT-TRC20 Monitor

A NestJS-based microservice for monitoring USDT-TRC20 transactions on the Tron blockchain through a private Tron node. The service provides real-time transaction monitoring via WebSocket connections.

## Features

- Real-time monitoring of USDT (TRC-20) transfers on Tron blockchain
- Connection to private Tron node (no public APIs like Trongrid or TronScan)
- SQLite database for persistent state management
- WebSocket server for broadcasting transfer events to connected clients
- Smart polling strategy: 1-second intervals when catching up, 3-second intervals when up-to-date
- Automatic reconnection with exponential backoff
- Address filtering for targeted monitoring
- Health check endpoint
- Docker containerization

## Tron Node HTTP API

The service uses the following Tron node HTTP endpoints:

- `GET /wallet/getnowblock` - Get the latest block
- `POST /wallet/getblockbynum` - Get a specific block by number
- `POST /wallet/gettransactioninfobyid` - Get transaction details (logs)

All communication is done through standard HTTP/JSON requests to the configured Tron node.

## Installation

### Prerequisites

- Node.js 18+ or Docker
- Access to a Tron node HTTP API

### Local Development Setup

1. Clone the repository:
```bash
git clone <repository-url>
cd tron-listener-test
```

2. Install dependencies:
```bash
npm install
```

3. Configure environment variables:
```bash
cp .env.example .env
# Edit .env with your configuration
```

4. Run the application:
```bash
# Development mode
npm run start:dev

# Production mode
npm run build
npm run start:prod
```

### Docker Setup

1. Configure environment variables:
```bash
cp .env.example .env
# Edit .env with your configuration
```

2. Build and run with Docker Compose:
```bash
docker compose up
```

The service will start on port 8080 (configurable via WS_PORT).

## Configuration

Create a `.env` file based on `.env.example`:

```bash
# Tron Node Connection
TRON_HTTP_URL={TRON_RPC}

# USDT Contract Address
USDT_CONTRACT=TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t

# Addresses to Monitor (comma-separated)
# Leave empty to monitor all USDT transfers
# Example: TYour1Address...,TYour2Address...
WATCH_ADDRESSES=

# Starting Block Number (optional, defaults to latest)
# Use this to start from a specific block
START_BLOCK=

# Number of Block Confirmations to Wait (optional, default: 0)
CONFIRMATIONS=0

# WebSocket Server Port
WS_PORT=8080
```

### Configuration Parameters

- **TRON_HTTP_URL**: URL of your Tron node HTTP API endpoint
- **USDT_CONTRACT**: USDT TRC-20 contract address (default: TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t)
- **WATCH_ADDRESSES**: Comma-separated list of Tron addresses to monitor (empty = monitor all)
- **START_BLOCK**: Block number to start monitoring from (empty = start from latest)
- **CONFIRMATIONS**: Number of block confirmations to wait before processing (0 = process immediately)
- **WS_PORT**: Port for HTTP and WebSocket server (default: 8080)

## Usage

### Health Check

Check if the service is running:

```bash
curl http://localhost:8080/health
```

Response:
```json
{
  "ok": true,
  "latestBlock": 65123456,
  "nodeConnected": true,
  "wsClients": 2
}
```

### WebSocket Connection

Connect to the WebSocket endpoint to receive real-time transfer events:

```bash
# Using wscat
npm install -g wscat
wscat -c ws://localhost:8080/ws
```

#### Hello Message

Upon connection, you'll receive a hello message:

```json
{
  "type": "hello",
  "network": "tron",
  "token": "usdt-trc20"
}
```

#### Transfer Events

When a USDT transfer is detected (matching your watch addresses), you'll receive:

```json
{
  "txID": "abcdef123456...",
  "blockNumber": 65123456,
  "timestamp": 1731245678,
  "from": "TFromAddress...",
  "to": "TToAddress...",
  "amount": "1500000",
  "decimals": 6,
  "tokenAddress": "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t"
}
```

Note: `amount` is in the smallest unit (for USDT with 6 decimals, divide by 1,000,000 to get USDT).

## Development

### Building for Production

```bash
npm run build
```

The compiled output will be in the `dist/` directory.

## Docker

### Building the Image

```bash
docker build -t tron-usdt-monitor .
```

### Running the Container

```bash
docker run -p 8080:8080 --env-file .env tron-usdt-monitor
```

### Using Docker Compose

```bash
# Start services
docker compose up

# Start in detached mode
docker compose up -d

# View logs
docker compose logs -f

# Stop services
docker compose down
```

## Troubleshooting

### Service can't connect to Tron node

- Verify `TRON_HTTP_URL` is correct in `.env`
- Check if the Tron node is accessible from your network
- Look for connection errors in logs

### No transfer events received

- Verify `WATCH_ADDRESSES` contains valid Tron addresses
- Check if those addresses have recent USDT transactions
- Try removing `WATCH_ADDRESSES` to monitor all transfers
- Verify you're connected to the WebSocket endpoint

### Database errors

- Check write permissions for the `data/` directory
- Delete `data/monitor.db` to reset the state
- Verify SQLite is properly installed (for local development)

### WebSocket connection issues

- Verify port 8080 is not in use by another service
- Check firewall settings
- Use `wscat` for testing: `wscat -c ws://localhost:8080/ws`

## Performance Considerations

- **Polling Strategy**: The service uses 1-second intervals when catching up and 3-second intervals when up-to-date, balancing responsiveness and resource usage
- **Database**: SQLite is sufficient for state management; for high-volume production use, consider PostgreSQL
- **Block Processing**: Processes blocks sequentially to maintain order and prevent database conflicts
- **Retry Logic**: Exponential backoff (up to 10 seconds) prevents overwhelming the Tron node during connectivity issues

## License

This project is licensed under the terms of the MIT license.