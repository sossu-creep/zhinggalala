
require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  Events
} = require("discord.js");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds
  ]
});

client.once(Events.ClientReady, (bot) => {
  console.log(`🎧 ${bot.user.tag} is online!`);
  console.log("🤎 Welcome to ZHINGGALALA!");
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === "ping") {
    await interaction.reply("🏓 ZHINGGALALA is alive! 🤎");
  }
});

client.login(process.env.DISCORD_TOKEN);
