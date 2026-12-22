import { MarketingTopicPage, topicMetadata } from "@/components/marketing-topic-page";
import { plumberPage } from "@/lib/marketing-pages";

export const metadata = topicMetadata(plumberPage);

export default function Page() {
  return <MarketingTopicPage page={plumberPage} />;
}
