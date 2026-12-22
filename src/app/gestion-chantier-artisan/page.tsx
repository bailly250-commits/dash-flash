import { MarketingTopicPage, topicMetadata } from "@/components/marketing-topic-page";
import { chantierPage } from "@/lib/marketing-pages";

export const metadata = topicMetadata(chantierPage);

export default function Page() {
  return <MarketingTopicPage page={chantierPage} />;
}
