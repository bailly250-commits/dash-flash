import { MarketingTopicPage, topicMetadata } from "@/components/marketing-topic-page";
import { electricianPage } from "@/lib/marketing-pages";

export const metadata = topicMetadata(electricianPage);

export default function Page() {
  return <MarketingTopicPage page={electricianPage} />;
}
