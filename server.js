const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');
const Anthropic = require('@anthropic-ai/sdk');

const app = express();
app.use(cors());
app.use(express.json());

// Your keys will go here (we'll add them later in Railway)
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_KEY
);

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});

// This is what happens when someone chats
app.post('/api/chat', async (req, res) => {
  try {
    const { message, businessId } = req.body;

    // Get business info
    const { data: business } = await supabase
      .from('businesses')
      .select('*')
      .eq('id', businessId)
      .single();

    // Ask Claude AI for a response
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1000,
      system: `You help qualify leads for ${business.name}. Services: ${business.services}. Pricing: ${business.pricing_range}. Ask about their project type, budget, and timeline. Be friendly!`,
      messages: [{ role: 'user', content: message }]
    });

    const reply = response.content[0].text;

    // Save conversation
    await supabase.from('conversations').insert({
      business_id: businessId,
      role: 'user',
      content: message
    });

    await supabase.from('conversations').insert({
      business_id: businessId,
      role: 'assistant',
      content: reply
    });

    res.json({ reply });
  } catch (error) {
    res.status(500).json({ error: 'Oops! Something broke.' });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'working!' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});