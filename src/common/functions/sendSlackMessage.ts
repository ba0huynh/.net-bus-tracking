enum SlackChannelWebhook {
	Notify = "https://hooks.slack.com/services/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",
}

export async function sendSlackMessage({
	webhookUrl = SlackChannelWebhook.Notify,
	text,
	imageUrls = [], // Changed to array
	videoUrls = [], // Changed to array
}: {
	webhookUrl?: SlackChannelWebhook;
	text: string;
	imageUrls?: string[];
	videoUrls?: string[];
}) {
	const blocks: any[] = [
		{
			type: "section",
			text: {
				type: "mrkdwn",
				text: text,
			},
		},
	];

	// Add a separate block for every image URL provided
	imageUrls.forEach((url, index) => {
		blocks.push({
			type: "image",
			image_url: url,
			alt_text: `Shared image ${index + 1}`,
		});
	});

	// Add a section for every video URL provided
	videoUrls.forEach((url) => {
		blocks.push({
			type: "section",
			text: {
				type: "mrkdwn",
				text: `*Video:* ${url}`,
			},
		});
	});

	await fetch(webhookUrl, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			text: text,
			blocks: blocks,
		}),
	});
}
