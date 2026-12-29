import { MarketingTopicPage, topicMetadata } from "@/components/marketing-topic-page";
import { microEntrepreneurPage } from "@/lib/marketing-pages";

export const metadata = topicMetadata(microEntrepreneurPage);

export default function Page() {
  return <MarketingTopicPage page={microEntrepreneurPage} />;
}
