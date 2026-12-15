import { deliveryTitle, deliveryCopy } from '@/content/delivery';
import { orderTelegram } from '@/content/contacts';
import OrderContact from './OrderContact';
import Link from 'next/link';
import { CubeIcon, PaperAirplaneIcon, ClockIcon, TruckIcon } from '@heroicons/react/24/outline';
import Breadcrumbs from './Breadcrumbs';

const steps = [
  { title: deliveryCopy.choose, Icon: CubeIcon,
    text: <>{deliveryCopy.chooseStart}<Link href="/catalog">{deliveryCopy.catalogLink}</Link>{deliveryCopy.chooseOr}<Link href="/constructor">{deliveryCopy.constructorLink}</Link>{deliveryCopy.chooseEnd}</> },
  { title: deliveryCopy.order, Icon: PaperAirplaneIcon,
    text: <>{deliveryCopy.orderStart}<OrderContact>{orderTelegram.handle}</OrderContact>{deliveryCopy.orderEnd}</> },
  { title: deliveryCopy.wait, Icon: ClockIcon, text: deliveryCopy.waitText },
  { title: deliveryCopy.pickup, Icon: TruckIcon,
    text: deliveryCopy.pickupText },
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
      <ol className="how-to-buy-steps" aria-label={deliveryCopy.stepLabel}>
        {steps.map(({ title, Icon, text }, index) => <li className="how-to-buy-step stack" key={title}>
          {index < steps.length - 1 && <div className="order-connector" aria-hidden="true">
            <svg className="order-connector-across" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path d="M0 50 Q50 -30 100 50" vectorEffect="non-scaling-stroke" />
            </svg>
            <svg className="order-connector-down" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path d="M50 0 C8 32 92 68 50 100" vectorEffect="non-scaling-stroke" />
            </svg>
          </div>}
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
