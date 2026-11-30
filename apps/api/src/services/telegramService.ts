export type NotificationResult = 'sent' | 'disabled' | 'failed';

export const sendTelegramNotification = async (message: string): Promise<NotificationResult> => {
  const { TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID } = process.env;

  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
    return 'disabled';
  }

  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        chat_id: TELEGRAM_CHAT_ID,
        text: message,
        parse_mode: 'Markdown',
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      const err = await response.text();
      console.error('Falha ao enviar notificação do Telegram:', err);
      return 'failed';
    }

    return 'sent';
  } catch (error) {
    console.error('Erro de rede ao enviar notificação do Telegram:', error);
    return 'failed';
  }
};
