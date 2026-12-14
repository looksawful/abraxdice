import { deliveryTitle, deliveryCopy } from '@/content/delivery';
import Link from 'next/link';
import { CubeIcon, PaperAirplaneIcon, ClockIcon, TruckIcon } from '@heroicons/react/24/outline';
import Breadcrumbs from './Breadcrumbs';

const steps = [
  { title: deliveryCopy.choose, Icon: CubeIcon,
    text: <>{deliveryCopy.chooseStart}<Link href="/catalog">{deliveryCopy.catalogLink}</Link>{deliveryCopy.chooseOr}<Link href="/constructor">{deliveryCopy.constructorLink}</Link>{deliveryCopy.chooseEnd}</> },
  { title: deliveryCopy.order, Icon: PaperAirplaneIcon,
    text: <>{deliveryCopy.orderStart}<Link href="/contacts#contact-form">{deliveryCopy.contactLink}</Link>{deliveryCopy.orderEnd}</> },
  { title: deliveryCopy.wait, Icon: ClockIcon, text: deliveryCopy.waitText },
  { title: deliveryCopy.pickup, Icon: TruckIcon,
    text: <>{deliveryCopy.pickupStart}<Link href="/contacts#delivery">{deliveryCopy.addressLink}</Link>{deliveryCopy.pickupEnd}</> },
];

export default function HowToBuy({ onHome = false }: { onHome?: boolean }) {
  return <section id={onHome ? 'how-to-buy' : undefined}
    className={onHome ? 'wrapper section how-to-buy how-to-buy-home stack' : 'wrapper section how-to-buy stack page-section'}>
    {!onHome && <Breadcrumbs current={deliveryTitle} />}
    <div className="how-to-buy-intro prose">
      {!onHome && <h1 className="page-title">{deliveryTitle}</h1>}
      <h2 className="section-title">{deliveryCopy.orderTitle}</h2>
      <p>{deliveryCopy.intro}</p>
    </div>
    <div className="order-route">
      {onHome && <svg className="order-route-line" viewBox="0 0 900 100" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 49 C126 49 137 -14 300 49 S479 109 600 49 S779 -14 900 49"
          fill="none" vectorEffect="non-scaling-stroke" />
      </svg>}
      <ol className="how-to-buy-steps" aria-label={deliveryCopy.stepLabel}>
        {steps.map(({ title, Icon, text }, index) => <li className="how-to-buy-step stack" key={title}>
          <div className="order-step-marker" aria-hidden="true">
            <Icon className="icon" />
            <span className="step-number">{index + 1}</span>
          </div>
          <div className="prose"><h3>{title}</h3><p>{text}</p></div>
        </li>)}
      </ol>
    </div>
  </section>;
}
