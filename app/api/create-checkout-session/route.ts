import { NextResponse } from 'next/server';
import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2026-09-30.endive' as Stripe.LatestApiVersion,
});

interface PaymentRequestBody {
  studentName?: string;
  feeAmount?: number | string;
  challanId?: string;
  invoiceId?: string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as PaymentRequestBody;
    const { studentName, feeAmount, challanId, invoiceId } = body;

    const origin = request.headers.get('origin') || 'http://localhost:3000';

    if (!feeAmount || !challanId || !invoiceId) {
      return NextResponse.json({ error: 'Missing required payment parameters.' }, { status: 400 });
    }

    // Stripe Checkout Session Creation (payment_method_types removed per API migration rules)
    const session = await stripe.checkout.sessions.create({
      line_items: [
        {
          price_data: {
            currency: 'pkr',
            product_data: {
              name: `School Fee - ${studentName || 'Student'}`,
              description: `Challan ID: ${challanId}`,
            },
            unit_amount: Math.round(Number(feeAmount) * 100),
          },
          quantity: 1,
        },
      ],
      mode: 'payment',
      success_url: `${origin}/fees-payment-success?stripe_success=true&invoice_id=${invoiceId}`,
      cancel_url: `${origin}/fees-payment-decline?stripe_cancel=true`,
    });

    return NextResponse.json({ url: session.url });
  } catch (error: unknown) {
    const errorObj = error as Error;
    console.error('Stripe API Error:', errorObj);
    return NextResponse.json({ error: errorObj.message || 'Internal Server Error' }, { status: 500 });
  }
}