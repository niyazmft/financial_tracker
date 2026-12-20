<template>
  <div class="mx-auto w-full max-w-4xl px-4 pb-12 pt-6 md:px-8 md:pb-16 md:pt-10">
    <PageHeader
      eyebrow="Legal"
      title="Terms of Service"
      subtitle="Last updated: January 25, 2026"
    />

    <Card>
      <template #content>
        <div class="space-y-8 text-sm leading-7 text-text-sub md:text-[0.95rem]">
          <section>
            <h2 class="mb-2 text-lg font-semibold tracking-tight text-text-main">
              1. Use of Service
            </h2>
            <p>Welcome to FinTrack. By accessing or using our website, you agree to be bound by these Terms of Service and our Privacy Policy. If you disagree with any part of the terms, you may not access the service.</p>
            <p class="mt-2">
              FinTrack is a personal finance management tool designed to help you track expenses, budget, and forecast cash flow. You agree to use it only for lawful purposes.
            </p>
          </section>

          <section>
            <h2 class="mb-2 text-lg font-semibold tracking-tight text-text-main">
              2. Accounts & Security
            </h2>
            <p>To use certain features, you must register for an account. You are responsible for maintaining the confidentiality of your account credentials (email and password) and for all activities that occur under your account.</p>
            <p class="mt-2">
              You agree to notify us immediately of any unauthorized use of your account or any other breach of security.
            </p>
          </section>

          <section>
            <h2 class="mb-2 text-lg font-semibold tracking-tight text-text-main">
              3. Subscription & Payments
            </h2>
            <p>Some features of the Service may be billed on a subscription basis ("Subscription(s)"). You will be billed in advance on a recurring and periodic basis (such as monthly or annually).</p>
          </section>

          <section>
            <h2 class="mb-2 text-lg font-semibold tracking-tight text-text-main">
              4. Termination
            </h2>
            <p>We may terminate or suspend your account immediately, without prior notice or liability, for any reason whatsoever, including without limitation if you breach the Terms.</p>
          </section>

          <section>
            <h2 class="mb-2 text-lg font-semibold tracking-tight text-text-main">
              5. Limitation of Liability
            </h2>
            <p>In no event shall FinTrack, nor its directors, employees, partners, agents, suppliers, or affiliates, be liable for any indirect, incidental, special, consequential or punitive damages, including without limitation, loss of profits, data, use, goodwill, or other intangible losses.</p>
          </section>
        </div>

        <div class="mt-10 flex justify-start border-t border-border-base pt-6">
          <Button
            label="Back to Login"
            icon="pi pi-arrow-left"
            severity="secondary"
            outlined
            @click="router.push('/login')"
          />
        </div>
      </template>
    </Card>
  </div>
</template>

<script setup>
import { useRouter } from 'vue-router';
import Card from 'primevue/card';
import Button from 'primevue/button';
import PageHeader from '../components/Shared/PageHeader.vue';

const router = useRouter();
</script>
