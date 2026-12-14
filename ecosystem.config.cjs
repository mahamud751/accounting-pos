module.exports = {
  apps: [
    {
      name: "accounting-pos",
      cwd: "/var/www/accounting-pos",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3091",
      env: {
        NODE_ENV: "production",
        PORT: 3091,
      },
      instances: 1,
      autorestart: true,
      max_memory_restart: "512M",
    },
  ],
};
