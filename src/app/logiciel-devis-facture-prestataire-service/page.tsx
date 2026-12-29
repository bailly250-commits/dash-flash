import { MarketingTopicPage, topicMetadata } from "@/components/marketing-topic-page";
import { servicePage } from "@/lib/marketing-pages";

export const metadata = topicMetadata(servicePage);

export default function Page() {
  return <MarketingTopicPage page={servicePage} />;
}
