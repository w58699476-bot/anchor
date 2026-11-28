export async function generateEncouragement(key: string, prompt: string): Promise<string> {
  if (!key) throw new Error('no key')
  const res = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model: 'deepseek-chat',
      messages: [
        {
          role: 'system',
          content:
            '你是 AnchorOS 的鼓励引擎。用温暖、克制、书摘/微故事风格的中文短句，鼓励正在坚持复利的人。不超过 60 字，不要客套。',
        },
        { role: 'user', content: prompt },
      ],
      temperature: 0.85,
      max_tokens: 220,
      stream: false,
    }),
  })
  if (!res.ok) throw new Error(`api error ${res.status}`)
  const data = await res.json()
  const text: string | undefined = data?.choices?.[0]?.message?.content
  return text?.trim() || '继续走，火苗不会辜负你。'
}
