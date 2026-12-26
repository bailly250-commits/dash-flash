export function helpAiEnabled(){
 return process.env.DASH_FLASH_HELP_AI_ENABLED==="yes"&&Boolean(process.env.OPENAI_API_KEY?.trim()&&process.env.OPENAI_HELP_MODEL?.trim());
}
