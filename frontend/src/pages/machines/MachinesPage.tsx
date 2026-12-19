import { ConnectComputerGuide, ConnectedComputers } from '@/features/computer'

/** `/w/:key/machines`: the signed-in person's connected machines and the guide to connect one (UI-SPEC 6.11). */
export function MachinesPage() {
  return (
    <div className="flex w-full max-w-[1100px] flex-col gap-6 p-4 md:p-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl leading-7 font-semibold">Machines</h1>
        <p className="text-muted-foreground">
          A machine runs your agents. Install the program, run orchestragent login, and start it.
        </p>
      </div>
      <section aria-labelledby="my-machines-title" className="flex flex-col gap-2">
        <h2 id="my-machines-title" className="text-base font-semibold">
          Your connected machines
        </h2>
        <ConnectedComputers />
      </section>
      <ConnectComputerGuide />
    </div>
  )
}
