import { MarketingTopicPage, topicMetadata } from "@/components/marketing-topic-page";
import { cleaningPage } from "@/lib/marketing-pages";

export const metadata = topicMetadata(cleaningPage);

export default function Page() {
  return <MarketingTopicPage page={cleaningPage} />;
}
