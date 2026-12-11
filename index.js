require("dotenv").config();
const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  SlashCommandBuilder,
} = require("discord.js");
const { LavalinkManager } = require("lavalink-client");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
  ],
});

// Initialize Lavalink v4 Manager for clear audio streaming
client.lavalink = new LavalinkManager({
  nodes: [
    {
      id: "main-node",
      host: process.env.LAVALINK_HOST,
      port: Number(process.env.LAVALINK_PORT) || 443,
      authorization: process.env.LAVALINK_PASSWORD,
      secure: process.env.LAVALINK_SECURE === "true",
    },
  ],
  sendToShard: (guildId, payload) => {
    const guild = client.guilds.cache.get(guildId);
    if (guild) guild.shard.send(payload);
  },
  autoSkip: true,
  client: {
    id: process.env.CLIENT_ID || "0",
    username: "ZHINGGALALA",
  },
});

// Forward raw Discord voice events to Lavalink
client.on("raw", (d) => client.lavalink.sendRawData(d));

// Slash commands definition
const commands = [
  new SlashCommandBuilder()
    .setName("play")
    .setDescription("Play a song or playlist with clear audio")
    .addStringOption((opt) =>
      opt.setName("query").setDescription("Song name or URL").setRequired(true)
    ),
  new SlashCommandBuilder()
    .setName("skip")
    .setDescription("Skip the current song"),
  new SlashCommandBuilder()
    .setName("stop")
    .setDescription("Stop the music and leave the voice channel"),
  new SlashCommandBuilder()
    .setName("queue")
    .setDescription("View the current music queue"),
];

// Bot startup
client.once("ready", async () => {
  console.log(`Logged in as ${client.user.tag}`);

  await client.lavalink.init({
    id: client.user.id,
    username: client.user.username,
  });

  await client.application.commands.set(commands);
  console.log("Slash commands registered!");
});

// Log Lavalink connection status
client.lavalink.nodeManager.on("connect", (node) => {
  console.log(`Connected to Lavalink node: ${node.id}`);
});

client.lavalink.nodeManager.on("error", (node, error) => {
  console.error(`Lavalink node ${node.id} error:`, error.message);
});

// Handle Slash Commands
client.on("interactionCreate", async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  const { commandName, member, guildId, channelId } = interaction;
  const voiceChannel = member.voice?.channel;

  if (commandName === "play") {
    if (!voiceChannel) {
      return interaction.reply({
        content: "Join a voice channel first!",
        ephemeral: true,
      });
    }

    await interaction.deferReply();
    const query = interaction.options.getString("query");

    let player = client.lavalink.getPlayer(guildId);
    if (!player) {
      player = client.lavalink.createPlayer({
        guildId,
        voiceChannelId: voiceChannel.id,
        textChannelId: channelId,
        selfDeaf: true,
        volume: 100,
      });
    }

    if (!player.connected) await player.connect();

    const res = await player.search({ query }, interaction.user);
    if (!res || !res.tracks.length) {
      return interaction.editReply("No tracks found for that search.");
    }

    if (res.loadType === "playlist") {
      await player.queue.add(res.tracks);
      const embed = new EmbedBuilder()
        .setColor(0xf59e0b)
        .setTitle("Playlist Added")
        .setDescription(`Added **${res.tracks.length}** tracks from **${res.playlist?.name || "Playlist"}**`);
      await interaction.editReply({ embeds: [embed] });
    } else {
      const track = res.tracks[0];
      await player.queue.add(track);
      const embed = new EmbedBuilder()
        .setColor(0xf59e0b)
        .setTitle("Added to Queue")
        .setDescription(`[${track.info.title}](${track.info.uri}) — **${track.info.author}**`);
      await interaction.editReply({ embeds: [embed] });
    }

    if (!player.playing) await player.play();
  }

  if (commandName === "skip") {
    const player = client.lavalink.getPlayer(guildId);
    if (!player || !player.playing) {
      return interaction.reply({ content: "Nothing is playing right now.", ephemeral: true });
    }
    if (player.queue.tracks.length === 0) {
      await player.stopPlaying();
      return interaction.reply("Skipped the last track.");
    }
    await player.skip();
    return interaction.reply("Skipped to the next track!");
  }

  if (commandName === "stop") {
    const player = client.lavalink.getPlayer(guildId);
    if (!player) {
      return interaction.reply({ content: "I'm not in a voice channel.", ephemeral: true });
    }
    await player.destroy();
    return interaction.reply("Stopped playback and left the voice channel.");
  }

  if (commandName === "queue") {
    const player = client.lavalink.getPlayer(guildId);
    if (!player || !player.queue.current) {
      return interaction.reply({ content: "The queue is empty.", ephemeral: true });
    }

    const current = player.queue.current;
    const upcoming = player.queue.tracks
      .slice(0, 10)
      .map((t, i) => `**${i + 1}.** ${t.info.title}`)
      .join("\n");

    const embed = new EmbedBuilder()
      .setColor(0xf59e0b)
      .setTitle("ZHINGGALALA Queue")
      .setDescription(
        `**Now Playing:** ${current.info.title}\n\n**Up Next:**\n${upcoming || "No more tracks in queue."}`
      );

    return interaction.reply({ embeds: [embed] });
  }
});

client.login(process.env.DISCORD_TOKEN);
