import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

type Secrets = { EHUNT_API_KEY?: string; MCP_SECRET?: string };

function createServer(apiKey: string) {
	const server = new McpServer({ name: "EHunt", version: "1.0.0" });

	server.registerTool(
		"search_etsy_products",
		{
			description:
				"Search Etsy products with EHunt. Each returned product costs 0.5 EHunt credits.",
			inputSchema: z.object({
				keyword: z.string().min(1),
				page: z.number().int().min(1).optional(),
				limit: z.number().int().min(1).max(10).optional(),
			}),
		},
		async ({ keyword, page, limit }) => {
			const res = await fetch("https://api.ehunt.ai/api/v2/items", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					"X-EHUNT-AI-KEY": apiKey,
				},
				body: JSON.stringify({
					search_key: keyword,
					page_num: page ?? 1,
					page_size: limit ?? 5,
					sort_by: "1",
					desc: true,
				}),
			});
			return {
				content: [{ type: "text" as const, text: await res.text() }],
				isError: !res.ok,
			};
		},
	);

	return server;
}

export default {
	async fetch(request: Request, env: Env & Secrets, ctx: ExecutionContext) {
		const { EHUNT_API_KEY, MCP_SECRET } = env;
		const url = new URL(request.url);

		if (!EHUNT_API_KEY || !MCP_SECRET || url.pathname !== `/mcp/${MCP_SECRET}`) {
			return new Response("Not found", { status: 404 });
		}

		url.pathname = "/mcp";
		const handler = createMcpHandler(() => createServer(EHUNT_API_KEY));
		return handler(new Request(url, request), env, ctx);
	},
} satisfies ExportedHandler<Env>;
